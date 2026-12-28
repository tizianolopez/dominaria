"""3-layer hybrid item-item fusion & offline evaluation suite for DOMINARIA.

Blends:
    B_hybrid = alpha * norm(B_cf) + beta * norm(B_sem) + gamma * norm(B_graph)

For games without collaborative interactions (cold-start / retro console exclusives),
each row smoothly reweights to:
    B_hybrid[i] = cold_beta * norm(B_sem)[i] + cold_gamma * norm(B_graph)[i]

so every game in the catalog produces rich, well-calibrated recommendations regardless
of whether it appeared on Steam or Amazon.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple

import numpy as np
import pandas as pd
import scipy.sparse as sp


@dataclass(frozen=True)
class HybridWeights:
    alpha_cf: float = 0.55
    beta_sem: float = 0.30
    gamma_graph: float = 0.15
    cold_beta_sem: float = 0.65
    cold_gamma_graph: float = 0.35
    topk_neighbors: int = 150


def align_matrix_to_catalog(
    B_sub: Optional[sp.csr_matrix],
    sub_game_ids: Optional[np.ndarray],
    catalog_game_ids: np.ndarray,
) -> sp.csr_matrix:
    """Embed a sub-catalog item-item matrix onto the full master catalog index."""
    n_cat = len(catalog_game_ids)
    if B_sub is None or sub_game_ids is None or len(sub_game_ids) == 0 or B_sub.nnz == 0:
        return sp.csr_matrix((n_cat, n_cat), dtype=np.float32)

    cat_map = {int(gid): i for i, gid in enumerate(catalog_game_ids)}
    remap = np.array([cat_map.get(int(gid), -1) for gid in sub_game_ids], dtype=np.int64)

    coo = B_sub.tocoo()
    mapped_r = remap[coo.row]
    mapped_c = remap[coo.col]
    valid = (mapped_r >= 0) & (mapped_c >= 0) & (mapped_r != mapped_c)
    if not np.any(valid):
        return sp.csr_matrix((n_cat, n_cat), dtype=np.float32)

    aligned = sp.csr_matrix(
        (coo.data[valid].astype(np.float32, copy=False), (mapped_r[valid], mapped_c[valid])),
        shape=(n_cat, n_cat),
        dtype=np.float32,
    )
    aligned.sum_duplicates()
    aligned.setdiag(0.0)
    aligned.eliminate_zeros()
    return aligned


def row_l2_normalize(mat: sp.csr_matrix) -> Tuple[sp.csr_matrix, np.ndarray]:
    """Row-wise L2 normalize a sparse matrix and return `(normalized, has_signal_mask)`."""
    mat = mat.tocsr().astype(np.float32, copy=True)
    sq_sums = np.asarray(mat.multiply(mat).sum(axis=1)).ravel()
    norms = np.sqrt(sq_sums)
    has_signal = norms > 1e-8
    inv_norms = np.zeros_like(norms, dtype=np.float32)
    inv_norms[has_signal] = 1.0 / norms[has_signal]
    normalized = (sp.diags(inv_norms) @ mat).tocsr().astype(np.float32)
    return normalized, has_signal


def _prune_rows_abs_topk(mat: sp.csr_matrix, k: int) -> sp.csr_matrix:
    """Keep the k largest |B_ij| entries per row so serving RAM stays compact."""
    mat = mat.tocsr()
    n = mat.shape[0]
    rows_out: List[np.ndarray] = []
    cols_out: List[np.ndarray] = []
    vals_out: List[np.ndarray] = []

    for i in range(n):
        start, end = mat.indptr[i], mat.indptr[i + 1]
        if start == end:
            continue
        c = mat.indices[start:end]
        v = mat.data[start:end]
        if len(v) > k:
            pick = np.argpartition(np.abs(v), len(v) - k)[len(v) - k :]
            c = c[pick]
            v = v[pick]
        rows_out.append(np.full(len(v), i, dtype=np.int32))
        cols_out.append(c.astype(np.int32, copy=False))
        vals_out.append(v.astype(np.float32, copy=False))

    if not rows_out:
        return sp.csr_matrix(mat.shape, dtype=np.float32)
    out = sp.csr_matrix(
        (np.concatenate(vals_out), (np.concatenate(rows_out), np.concatenate(cols_out))),
        shape=mat.shape,
        dtype=np.float32,
    )
    out.eliminate_zeros()
    return out


def fuse_hybrid_matrices(
    *,
    catalog_game_ids: np.ndarray,
    B_cf: Optional[sp.csr_matrix] = None,
    cf_game_ids: Optional[np.ndarray] = None,
    B_sem: Optional[sp.csr_matrix] = None,
    B_graph: Optional[sp.csr_matrix] = None,
    weights: HybridWeights = HybridWeights(),
) -> Tuple[sp.csr_matrix, Dict[str, object]]:
    """Fuse aligned CF, semantic, and IGDB graph layers into a single sparse `game_B`."""
    n = len(catalog_game_ids)
    if n == 0:
        return sp.csr_matrix((0, 0), dtype=np.float32), {"n_games": 0}

    cf_aligned = align_matrix_to_catalog(B_cf, cf_game_ids, catalog_game_ids)
    sem_mat = B_sem.tocsr() if B_sem is not None else sp.csr_matrix((n, n), dtype=np.float32)
    graph_mat = B_graph.tocsr() if B_graph is not None else sp.csr_matrix((n, n), dtype=np.float32)

    cf_norm, has_cf = row_l2_normalize(cf_aligned)
    sem_norm, has_sem = row_l2_normalize(sem_mat)
    graph_norm, has_graph = row_l2_normalize(graph_mat)

    # Row-level adaptive weights: warm items use (alpha, beta, gamma); cold items avoid diluting
    # their semantic + graph signal just because they weren't on Steam/Amazon.
    w_cf = np.where(has_cf, weights.alpha_cf, 0.0).astype(np.float32)
    w_sem = np.where(has_cf, weights.beta_sem, weights.cold_beta_sem).astype(np.float32)
    w_graph = np.where(has_cf, weights.gamma_graph, weights.cold_gamma_graph).astype(np.float32)

    # If a game has no graph neighbors, redistribute graph weight to semantic (and CF if present).
    no_graph = ~has_graph
    w_sem = np.where(no_graph & has_sem, w_sem + w_graph, w_sem)
    w_graph = np.where(no_graph, 0.0, w_graph)

    # Normalize active row weights to sum to 1 when at least one layer has signal.
    total_w = (
        np.where(has_cf, w_cf, 0.0)
        + np.where(has_sem, w_sem, 0.0)
        + np.where(has_graph, w_graph, 0.0)
    )
    safe_total = np.where(total_w > 1e-8, total_w, 1.0)
    w_cf = w_cf / safe_total
    w_sem = w_sem / safe_total
    w_graph = w_graph / safe_total

    fused = (
        sp.diags(w_cf) @ cf_norm
        + sp.diags(w_sem) @ sem_norm
        + sp.diags(w_graph) @ graph_norm
    ).tocsr().astype(np.float32)
    fused.setdiag(0.0)
    fused.eliminate_zeros()

    if weights.topk_neighbors > 0:
        fused = _prune_rows_abs_topk(fused, weights.topk_neighbors)

    stats = {
        "n_games": int(n),
        "cf_covered_games": int(has_cf.sum()),
        "sem_covered_games": int(has_sem.sum()),
        "graph_covered_games": int(has_graph.sum()),
        "cf_coverage_pct": round(100.0 * float(has_cf.mean()), 2),
        "hybrid_nnz": int(fused.nnz),
        "avg_neighbors": round(float(fused.nnz) / max(n, 1), 2),
    }
    return fused, stats


# ----------------------------------------------------------------- offline evaluation
def ndcg_at_k(recommended: Sequence[int], relevant: Iterable[int], k: int = 10) -> float:
    """Binary NDCG@K over a ranked list of recommended `game_id`s."""
    rel_set = set(int(x) for x in relevant)
    if not rel_set or k <= 0:
        return 0.0
    dcg = 0.0
    for rank, gid in enumerate(recommended[:k], start=1):
        if int(gid) in rel_set:
            dcg += 1.0 / np.log2(rank + 1)
    ideal_hits = min(len(rel_set), k)
    idcg = sum(1.0 / np.log2(rank + 1) for rank in range(1, ideal_hits + 1))
    return float(dcg / idcg) if idcg > 0 else 0.0


def recall_at_k(recommended: Sequence[int], relevant: Iterable[int], k: int = 10) -> float:
    """Recall@K over a ranked list of recommended `game_id`s."""
    rel_set = set(int(x) for x in relevant)
    if not rel_set or k <= 0:
        return 0.0
    hits = sum(1 for gid in recommended[:k] if int(gid) in rel_set)
    return float(hits / len(rel_set))


def split_user_holdout(
    interactions_df: pd.DataFrame,
    holdout_ratio: float = 0.2,
    min_user_items: int = 4,
    seed: int = 42,
) -> Tuple[pd.DataFrame, pd.DataFrame]:
    """Per-user holdout split for offline ranking evaluation."""
    if interactions_df.empty:
        return interactions_df.copy(), interactions_df.copy()
    rng = np.random.default_rng(seed)
    train_parts: List[pd.DataFrame] = []
    test_parts: List[pd.DataFrame] = []

    for _, group in interactions_df.groupby("user_id", sort=False):
        n = len(group)
        if n < min_user_items:
            train_parts.append(group)
            continue
        n_test = max(1, int(round(n * holdout_ratio)))
        n_test = min(n_test, n - 1)
        perm = rng.permutation(n)
        test_parts.append(group.iloc[perm[:n_test]])
        train_parts.append(group.iloc[perm[n_test:]])

    train_df = pd.concat(train_parts, ignore_index=True) if train_parts else interactions_df.iloc[:0].copy()
    test_df = pd.concat(test_parts, ignore_index=True) if test_parts else interactions_df.iloc[:0].copy()
    return train_df, test_df


def evaluate_matrix_offline(
    B: sp.csr_matrix,
    catalog_game_ids: np.ndarray,
    train_df: pd.DataFrame,
    test_df: pd.DataFrame,
    catalogue_df: pd.DataFrame,
    *,
    k: int = 10,
    max_eval_users: int = 2000,
    seed: int = 42,
) -> Dict[str, Any]:
    """Compute offline NDCG@K, Recall@K, franchise diversity, and per-console coverage."""
    game_to_idx = {int(g): i for i, g in enumerate(catalog_game_ids)}
    franchise_map: Dict[int, Optional[str]] = {}
    platform_map: Dict[int, List[str]] = {}
    for row in catalogue_df.itertuples(index=False):
        gid = int(row.igdb_id)
        fr = getattr(row, "franchises", None)
        franchise_map[gid] = str(fr[0]) if isinstance(fr, (list, tuple, np.ndarray)) and len(fr) > 0 else None
        pl = getattr(row, "platforms", None)
        platform_map[gid] = list(pl) if isinstance(pl, (list, tuple, np.ndarray)) else []

    train_by_user = train_df.groupby("user_id")["game_id"].apply(list).to_dict()
    test_by_user = test_df.groupby("user_id")["game_id"].apply(list).to_dict()
    eval_users = [u for u in test_by_user if u in train_by_user]
    if len(eval_users) > max_eval_users:
        rng = np.random.default_rng(seed)
        eval_users = rng.choice(eval_users, size=max_eval_users, replace=False).tolist()

    ndcgs: List[float] = []
    recalls: List[float] = []
    diversities: List[float] = []
    rec_console_hits: Dict[str, int] = {}

    for uid in eval_users:
        seen_ids = train_by_user[uid]
        seen_idx = [game_to_idx[int(g)] for g in seen_ids if int(g) in game_to_idx]
        if not seen_idx:
            continue
        scores = np.asarray(B[seen_idx].astype(np.float64).sum(axis=0)).ravel()
        scores[seen_idx] = -np.inf
        top_idx = np.argsort(-scores, kind="stable")[:k]
        recs = [int(catalog_game_ids[i]) for i in top_idx if np.isfinite(scores[i])]
        if not recs:
            continue

        truth = test_by_user[uid]
        ndcgs.append(ndcg_at_k(recs, truth, k=k))
        recalls.append(recall_at_k(recs, truth, k=k))

        # Franchise diversity: unique franchises / k (treating standalone games as unique).
        fr_tokens = [franchise_map.get(g) or f"__solo_{g}" for g in recs]
        diversities.append(len(set(fr_tokens)) / len(recs))
        for g in recs:
            for p in platform_map.get(g, []):
                rec_console_hits[p] = rec_console_hits.get(p, 0) + 1

    # Structural console coverage across the full hybrid matrix (fraction of console games with >= 1 neighbor).
    row_nnz = np.diff(B.indptr)
    console_neighbor_coverage: Dict[str, float] = {}
    console_totals: Dict[str, Tuple[int, int]] = {}
    for idx, gid in enumerate(catalog_game_ids):
        has_nb = 1 if row_nnz[idx] > 0 else 0
        for p in platform_map.get(int(gid), []):
            tot, cov = console_totals.get(p, (0, 0))
            console_totals[p] = (tot + 1, cov + has_nb)
    for p, (tot, cov) in sorted(console_totals.items()):
        console_neighbor_coverage[p] = round(100.0 * cov / max(tot, 1), 1)

    return {
        "eval_users": len(ndcgs),
        f"ndcg@{k}": round(float(np.mean(ndcgs)), 4) if ndcgs else 0.0,
        f"recall@{k}": round(float(np.mean(recalls)), 4) if recalls else 0.0,
        "franchise_diversity": round(float(np.mean(diversities)), 4) if diversities else 0.0,
        "console_neighbor_coverage_pct": console_neighbor_coverage,
        "recommended_console_hits": dict(sorted(rec_console_hits.items(), key=lambda kv: -kv[1])),
    }
