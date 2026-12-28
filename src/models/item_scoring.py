"""Production item-item game scorer (NumPy + SciPy only — zero ML deps online).

Evolves the proven `ItemMatrix` pattern from `team-B1-recsys` for DOMINARIA:
  - Continuous 0..100 weighting from the 50/50 Objective + Subjective diary model:
      * S+/S/A/B+ games pull strongly toward similar gems.
      * Low D/F scores apply a soft negative penalty (-0.35 max).
      * Any rated/played/abandoned game is excluded in `mode="discover"`.
  - Selectable `score_basis`: `"final"` (50/50), `"subjective"`, or `"objective"`.
  - `mode="discover"` (new games) vs `mode="backlog"` (ranks ONLY the user's `Pendiente` games).
  - Owned-console & genre filtering via `allowed_game_ids`.
  - Optional `diverse_franchises=True` anti-franchise-bubble cap (max 1 game per series in top-N).
  - Rich explanations: `"Porque le pusiste S a Shadow of the Colossus"`.
  - Similar games (`similar_games(game_id, n)`) via symmetric `B[i, j] + B[j, i]`.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Dict, Iterable, List, Optional, Sequence, Tuple

import numpy as np
import scipy.sparse as sp

from src.models.scoring import (
    SignalConfig,
    score_to_signal_weight,
    score_to_tier,
    select_basis_score,
)


@dataclass(frozen=True)
class DiaryEntry:
    """Minimal user-game diary signal consumed by `GameMatrix`."""

    game_id: int
    status: str = "Completado"
    objective_score: Optional[float] = None
    subjective_score: Optional[float] = None
    final_score: Optional[float] = None

    def effective_score(self, score_basis: str = "final") -> Optional[float]:
        return select_basis_score(
            final_score=self.final_score,
            objective_score=self.objective_score,
            subjective_score=self.subjective_score,
            score_basis=score_basis,
        )


@dataclass(frozen=True)
class Recommendation:
    game_id: int
    score: float
    because_game_id: Optional[int] = None
    because_score: Optional[float] = None
    because_tier: Optional[str] = None
    because_contribution: Optional[float] = None


@dataclass
class GameMatrix:
    """Lightweight precomputed item-item similarity matrix for real-time DOMINARIA serving."""

    B: sp.csr_matrix
    idx_to_game: np.ndarray
    game_to_idx: Dict[int, int] = field(default_factory=dict, repr=False)
    franchise_by_game: Dict[int, Optional[str]] = field(default_factory=dict, repr=False)

    def __post_init__(self) -> None:
        self.B = sp.csr_matrix(self.B, dtype=np.float32)
        self.idx_to_game = np.asarray(self.idx_to_game, dtype=np.int64)
        if self.B.shape[0] != self.B.shape[1] or self.B.shape[0] != len(self.idx_to_game):
            raise ValueError(
                f"Matrix shape {self.B.shape} does not match {len(self.idx_to_game)} games."
            )
        if not self.game_to_idx:
            self.game_to_idx = {int(g): i for i, g in enumerate(self.idx_to_game)}

    def _dedupe_entries(self, entries: Iterable[DiaryEntry]) -> Dict[int, DiaryEntry]:
        out: Dict[int, DiaryEntry] = {}
        for entry in entries:
            out[int(entry.game_id)] = entry
        return out

    def _active_weights(
        self,
        entries: Dict[int, DiaryEntry],
        *,
        score_basis: str = "final",
        signal_cfg: SignalConfig = SignalConfig(),
    ) -> Tuple[np.ndarray, np.ndarray, Dict[int, Tuple[float, Optional[str]]]]:
        """Return `(sorted_item_indices, weights_float64, score_meta_by_idx)`."""
        rows: List[Tuple[int, float, float, Optional[str]]] = []
        for gid, entry in entries.items():
            idx = self.game_to_idx.get(gid)
            if idx is None:
                continue
            sc = entry.effective_score(score_basis=score_basis)
            if sc is None:
                continue
            w = score_to_signal_weight(sc, cfg=signal_cfg)
            if w != 0.0:
                rows.append((idx, w, sc, score_to_tier(sc)))

        rows.sort(key=lambda r: r[0])
        if not rows:
            return np.array([], dtype=np.int64), np.array([], dtype=np.float64), {}
        idxs = np.array([r[0] for r in rows], dtype=np.int64)
        weights = np.array([r[1] for r in rows], dtype=np.float64)
        meta = {r[0]: (r[2], r[3]) for r in rows}
        return idxs, weights, meta

    def score_diary(
        self,
        entries: Iterable[DiaryEntry],
        *,
        mode: str = "discover",
        score_basis: str = "final",
        signal_cfg: SignalConfig = SignalConfig(),
    ) -> np.ndarray:
        """Compute deterministic float64 ranking scores for every catalog game.

        - `mode="discover"`: excludes all games already in the user's diary (played, playing,
          pending, or abandoned).
        - `mode="backlog"`: scores ONLY games marked `status == "Pendiente"` (unrated backlog).
        """
        if mode not in ("discover", "backlog"):
            raise ValueError(f"Unknown mode {mode!r}; expected 'discover' or 'backlog'")

        deduped = self._dedupe_entries(entries)
        idxs, weights, _ = self._active_weights(deduped, score_basis=score_basis, signal_cfg=signal_cfg)
        if len(idxs) == 0:
            scores = np.zeros(self.B.shape[1], dtype=np.float64)
        else:
            weighted_rows = self.B[idxs].astype(np.float64)
            scores = np.asarray(weights @ weighted_rows).ravel()

        if mode == "discover":
            exclude = [self.game_to_idx[gid] for gid in deduped if gid in self.game_to_idx]
            if exclude:
                scores[exclude] = -np.inf
        else:
            keep = np.zeros(len(scores), dtype=bool)
            for gid, entry in deduped.items():
                if entry.status == "Pendiente" and gid in self.game_to_idx:
                    keep[self.game_to_idx[gid]] = True
            scores[~keep] = -np.inf

        return scores

    def recommend(
        self,
        entries: Iterable[DiaryEntry],
        *,
        n: int = 10,
        mode: str = "discover",
        score_basis: str = "final",
        allowed_game_ids: Optional[Iterable[int]] = None,
        diverse_franchises: bool = True,
        max_per_franchise: int = 1,
        signal_cfg: SignalConfig = SignalConfig(),
    ) -> List[Recommendation]:
        """Return up to `n` personalized, explained game recommendations."""
        if n <= 0:
            return []

        deduped = self._dedupe_entries(entries)
        idxs, weights, meta = self._active_weights(deduped, score_basis=score_basis, signal_cfg=signal_cfg)
        if len(idxs) == 0 or not np.any(weights > 0):
            return []

        scores = self.score_diary(deduped.values(), mode=mode, score_basis=score_basis, signal_cfg=signal_cfg)
        if allowed_game_ids is not None:
            keep = np.zeros(len(scores), dtype=bool)
            allowed_idx = [self.game_to_idx[int(g)] for g in allowed_game_ids if int(g) in self.game_to_idx]
            if allowed_idx:
                keep[allowed_idx] = True
            scores[~keep] = -np.inf

        order = np.argsort(-scores, kind="stable")
        chosen_idx: List[int] = []
        franchise_counts: Dict[str, int] = {}

        for i in order:
            if not np.isfinite(scores[i]):
                break
            gid = int(self.idx_to_game[i])
            if diverse_franchises and max_per_franchise > 0:
                fr = self.franchise_by_game.get(gid)
                if fr:
                    count = franchise_counts.get(fr, 0)
                    if count >= max_per_franchise:
                        continue
                    franchise_counts[fr] = count + 1
            chosen_idx.append(int(i))
            if len(chosen_idx) >= n:
                break

        if not chosen_idx:
            return []

        # Compute exact strongest positive contributor ("Porque le pusiste S a ...").
        pos_mask = weights > 0
        pos_idxs = idxs[pos_mask]
        pos_weights = weights[pos_mask]
        sub_B = self.B[pos_idxs][:, chosen_idx].toarray().astype(np.float64)
        contribs = sub_B * pos_weights[:, None]
        best_rows = contribs.argmax(axis=0)

        results: List[Recommendation] = []
        for col_pos, target_idx in enumerate(chosen_idx):
            target_gid = int(self.idx_to_game[target_idx])
            best_row = int(best_rows[col_pos])
            best_val = float(contribs[best_row, col_pos])
            if best_val > 0:
                src_idx = int(pos_idxs[best_row])
                src_gid = int(self.idx_to_game[src_idx])
                src_score, src_tier = meta[src_idx]
                results.append(
                    Recommendation(
                        game_id=target_gid,
                        score=float(scores[target_idx]),
                        because_game_id=src_gid,
                        because_score=src_score,
                        because_tier=src_tier,
                        because_contribution=best_val,
                    )
                )
            else:
                results.append(Recommendation(game_id=target_gid, score=float(scores[target_idx])))
        return results

    def similar_games(
        self,
        game_id: int,
        *,
        n: int = 10,
        allowed_game_ids: Optional[Iterable[int]] = None,
    ) -> List[Tuple[int, float]]:
        """Top-N games closest to `game_id` via symmetric similarity `B[i, j] + B[j, i]`."""
        i = self.game_to_idx[int(game_id)]
        outgoing = np.asarray(self.B[i].toarray(), dtype=np.float64).ravel()
        incoming = np.asarray(self.B[:, i].toarray(), dtype=np.float64).ravel()
        sim = outgoing + incoming
        sim[i] = -np.inf

        if allowed_game_ids is not None:
            keep = np.zeros(len(sim), dtype=bool)
            allowed_idx = [self.game_to_idx[int(g)] for g in allowed_game_ids if int(g) in self.game_to_idx]
            if allowed_idx:
                keep[allowed_idx] = True
            sim[~keep] = -np.inf

        order = np.argsort(-sim, kind="stable")[: max(int(n), 0)]
        return [
            (int(self.idx_to_game[j]), float(sim[j]))
            for j in order
            if np.isfinite(sim[j]) and sim[j] > 0
        ]


def build_franchise_map(game_ids: Sequence[int], franchises_col: Sequence[object]) -> Dict[int, Optional[str]]:
    """Extract primary franchise name per game for anti-franchise-bubble diversification."""
    out: Dict[int, Optional[str]] = {}
    for gid, raw in zip(game_ids, franchises_col):
        if isinstance(raw, (list, tuple, np.ndarray)) and len(raw) > 0 and raw[0]:
            out[int(gid)] = str(raw[0]).strip().lower()
        else:
            out[int(gid)] = None
    return out
