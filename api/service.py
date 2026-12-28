"""Core DOMINARIA catalog, recommendation, onboarding, and diary-statistics service."""
from __future__ import annotations

import csv
import io
import os
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple

import yaml

from api.precomputed import ServingBundle, ensure_serving_files, load_serving_bundle
from api.profile_store import SavedGameRecord
from src.data.platforms import (
    PLATFORM_BY_CODE,
    PLATFORMS,
    default_case_format,
    normalize_platform,
)
from src.models.item_scoring import DiaryEntry, GameMatrix
from src.models.scoring import TIER_ORDER, VALID_STATUSES


class GameNotFoundError(Exception):
    """The requested IGDB game_id is not in the catalog."""


class UnknownGenreError(Exception):
    """The requested genre does not exist in the catalog."""


class UnknownMoodError(Exception):
    """The requested mood is not defined in params.yaml."""


class UnknownPlatformError(Exception):
    """The requested platform code is not recognized."""


def _load_serving_yaml(params_path: Path | str = "params.yaml") -> Dict[str, Any]:
    path = Path(params_path)
    if not path.exists():
        return {}
    with open(path, "r", encoding="utf-8") as f:
        cfg = yaml.safe_load(f) or {}
    return dict(cfg.get("serving") or {})


class DominariaService:
    """In-memory catalog + GameMatrix serving engine (zero heavy ML dependencies)."""

    def __init__(
        self,
        bundle: ServingBundle,
        *,
        moods: Optional[Dict[str, Dict[str, List[str]]]] = None,
        min_popular_ratings: int = 30,
        onboarding_target: int = 10,
    ) -> None:
        self.manifest = bundle.manifest
        self.model_version = str(bundle.manifest.get("model_version") or "v1.0")
        self.onboarding_target = int(onboarding_target)
        self._min_popular_ratings = int(min_popular_ratings)
        self._catalogue = bundle.catalogue
        self._by_id: Dict[int, Dict[str, Any]] = {g["game_id"]: g for g in self._catalogue}
        self._popular_ids: List[int] = [gid for gid in bundle.popular_ids if gid in self._by_id]
        self._popular_scores: Dict[int, float] = bundle.popular_scores
        self._game_matrix: GameMatrix = bundle.game_matrix

        # Fast lookup sets by platform, genre, and theme.
        self._by_platform: Dict[str, set[int]] = {}
        self._by_genre: Dict[str, set[int]] = {}
        self._by_theme: Dict[str, set[int]] = {}
        for game in self._catalogue:
            gid = game["game_id"]
            for p in game["platforms"]:
                self._by_platform.setdefault(p, set()).add(gid)
            for g in game["genres"]:
                self._by_genre.setdefault(g, set()).add(gid)
            for t in game["themes"]:
                self._by_theme.setdefault(t, set()).add(gid)

        self._genre_lookup: Dict[str, str] = {g.lower(): g for g in self._by_genre}
        self.genres: List[str] = sorted(self._by_genre.keys())

        # Mood definitions from params.yaml (matching genres and/or themes).
        self.moods: Dict[str, Dict[str, List[str]]] = {}
        self._mood_ids: Dict[str, set[int]] = {}
        for raw_mood, spec in (moods or {}).items():
            key = raw_mood.strip().lower()
            m_genres = [
                self._genre_lookup[g.strip().lower()]
                for g in (spec.get("genres") or [])
                if g.strip().lower() in self._genre_lookup
            ]
            m_themes = [str(t).strip() for t in (spec.get("themes") or []) if str(t).strip()]
            g_ids: set[int] = set()
            for g in m_genres:
                g_ids.update(self._by_genre.get(g, set()))
            t_ids: set[int] = set()
            for t in m_themes:
                for theme_key, ids in self._by_theme.items():
                    if theme_key.lower() == t.lower():
                        t_ids.update(ids)
            # When both genres and themes are specified, keep games matching either strong theme
            # or (genre AND theme) if non-empty; union fallback ensures plenty of games on every console.
            combined = (g_ids & t_ids) if (g_ids and t_ids) else (g_ids | t_ids)
            if len(combined) < 40:
                combined = g_ids | t_ids
            self.moods[key] = {"genres": m_genres, "themes": m_themes}
            self._mood_ids[key] = combined

        # Pre-sorted lists for fast catalogue pagination.
        self._catalogue_most_rated = sorted(
            self._catalogue,
            key=lambda g: (-g["total_rating_count"], -(g["total_score"] or 0.0), g["game_id"]),
        )

    @classmethod
    def from_artifacts(
        cls,
        artifacts_dir: Path | str,
        *,
        params_path: Path | str = "params.yaml",
        verify_checksums: bool = False,
    ) -> "DominariaService":
        cfg = _load_serving_yaml(params_path)
        bundle = load_serving_bundle(artifacts_dir, verify_checksums=verify_checksums)
        return cls(
            bundle,
            moods=cfg.get("moods") or {},
            min_popular_ratings=int(cfg.get("min_popular_ratings", 30)),
            onboarding_target=int(cfg.get("onboarding_target", 10)),
        )

    @classmethod
    def from_env(cls) -> "DominariaService":
        params_path = os.getenv("PARAMS_PATH", "params.yaml")
        cfg = _load_serving_yaml(params_path)
        artifacts_dir = ensure_serving_files(
            os.getenv("SERVING_ARTIFACTS_DIR") or cfg.get("artifacts_dir") or "artifacts/serving"
        )
        return cls.from_artifacts(artifacts_dir, params_path=params_path)

    # ------------------------------------------------------------ canonical validators
    @property
    def platforms_meta(self) -> List[Dict[str, Any]]:
        return [
            {
                "code": p.code,
                "name": p.name,
                "brand": p.brand,
                "case_format": p.case_format,
                "generation": p.generation,
                "accent_hex": p.accent_hex,
                "n_games": len(self._by_platform.get(p.code, set())),
            }
            for p in PLATFORMS
            if p.code in self._by_platform
        ]

    def canonical_genre(self, genre: str) -> str:
        hit = self._genre_lookup.get(genre.strip().lower())
        if not hit:
            raise UnknownGenreError(f"Unknown genre {genre!r}")
        return hit

    def canonical_mood(self, mood: str) -> str:
        key = mood.strip().lower()
        if key not in self.moods:
            raise UnknownMoodError(f"Unknown mood {mood!r}")
        return key

    def canonical_platforms(self, platforms: Optional[Sequence[str]]) -> List[str]:
        if not platforms:
            return []
        out: List[str] = []
        for raw in platforms:
            code = normalize_platform(raw)
            if not code:
                raise UnknownPlatformError(f"Unknown platform {raw!r}")
            if code not in out:
                out.append(code)
        return out

    def _allowed_game_ids(
        self,
        *,
        platforms: Sequence[str] = (),
        genre: Optional[str] = None,
        mood: Optional[str] = None,
    ) -> Optional[set[int]]:
        allowed: Optional[set[int]] = None
        if platforms:
            p_set: set[int] = set()
            for code in platforms:
                p_set.update(self._by_platform.get(code, set()))
            allowed = p_set
        if genre:
            g_set = self._by_genre.get(genre, set())
            allowed = g_set if allowed is None else (allowed & g_set)
        if mood:
            m_set = self._mood_ids.get(mood, set())
            allowed = m_set if allowed is None else (allowed & m_set)
        return allowed

    # ------------------------------------------------------------ recommendations
    def recommend(
        self,
        *,
        entries: Sequence[DiaryEntry] = (),
        n: int = 10,
        platforms: Optional[Sequence[str]] = None,
        genre: Optional[str] = None,
        mood: Optional[str] = None,
        mode: str = "discover",
        score_basis: str = "final",
        diverse_franchises: bool = True,
    ) -> Tuple[bool, List[Dict[str, Any]]]:
        """Return `(is_personalized, list_of_enriched_recommendations)`."""
        canon_plats = self.canonical_platforms(platforms)
        canon_genre = self.canonical_genre(genre) if genre else None
        canon_mood = self.canonical_mood(mood) if mood else None
        allowed = self._allowed_game_ids(platforms=canon_plats, genre=canon_genre, mood=canon_mood)

        # Personalized hybrid scoring when the user has rated/liked games.
        if entries:
            recs = self._game_matrix.recommend(
                entries,
                n=n,
                mode=mode,
                score_basis=score_basis,
                allowed_game_ids=allowed,
                diverse_franchises=diverse_franchises,
                max_per_franchise=1,
            )
            if recs:
                out = []
                for rec in recs:
                    game = self._by_id.get(rec.game_id)
                    if not game:
                        continue
                    src_game = self._by_id.get(rec.because_game_id) if rec.because_game_id else None
                    because_title = src_game["name"] if src_game else None
                    because_text = None
                    if because_title and rec.because_tier:
                        because_text = f"Porque le pusiste {rec.because_tier} a {because_title}"
                    elif because_title:
                        because_text = f"Porque te gustó {because_title}"
                    out.append(
                        self._format_recommendation(
                            game,
                            score=round(rec.score, 4),
                            preferred_platforms=canon_plats,
                            because_game_id=rec.because_game_id,
                            because_title=because_title,
                            because_tier=rec.because_tier,
                            because_text=because_text,
                        )
                    )
                return True, out

        # Guest / cold-start fallback: Bayesian popular ranking filtered by consoles/genre/mood.
        exclude_ids = {e.game_id for e in entries} if mode == "discover" else set()
        backlog_ids = {e.game_id for e in entries if e.status == "Pendiente"} if mode == "backlog" else None

        fallback: List[Dict[str, Any]] = []
        for gid in self._popular_ids:
            if gid in exclude_ids:
                continue
            if backlog_ids is not None and gid not in backlog_ids:
                continue
            if allowed is not None and gid not in allowed:
                continue
            game = self._by_id[gid]
            fallback.append(
                self._format_recommendation(
                    game,
                    score=round(self._popular_scores.get(gid, 0.0), 4),
                    preferred_platforms=canon_plats,
                )
            )
            if len(fallback) >= n:
                break
        return False, fallback

    def _format_recommendation(
        self,
        game: Dict[str, Any],
        *,
        score: float,
        preferred_platforms: Sequence[str] = (),
        because_game_id: Optional[int] = None,
        because_title: Optional[str] = None,
        because_tier: Optional[str] = None,
        because_text: Optional[str] = None,
    ) -> Dict[str, Any]:
        # Pick the case format matching one of the user's owned platforms when possible!
        matched_plat = next((p for p in preferred_platforms if p in game["platforms"]), None)
        case_fmt = default_case_format(game["platforms"], preferred=matched_plat)
        return {
            "game_id": game["game_id"],
            "name": game["name"],
            "release_year": game["release_year"],
            "platforms": game["platforms"],
            "case_format": case_fmt,
            "cover_url": game["cover_url"],
            "genres": game["genres"],
            "developers": game["developers"],
            "critic_score": game["critic_score"],
            "community_score": game["community_score"],
            "badges": game["badges"],
            "youtube_video_id": game["youtube_video_id"],
            "score": score,
            "because_game_id": because_game_id,
            "because_title": because_title,
            "because_tier": because_tier,
            "because_text": because_text,
        }

    # ------------------------------------------------------------ catalogue & details
    def get_game(self, game_id: int) -> Dict[str, Any]:
        game = self._by_id.get(int(game_id))
        if game is None:
            raise GameNotFoundError(f"Game {game_id} not found in catalog")
        return dict(game)

    def similar_games(
        self,
        game_id: int,
        *,
        n: int = 8,
        platforms: Optional[Sequence[str]] = None,
    ) -> List[Dict[str, Any]]:
        if int(game_id) not in self._by_id:
            raise GameNotFoundError(f"Game {game_id} not found in catalog")
        canon_plats = self.canonical_platforms(platforms)
        allowed = self._allowed_game_ids(platforms=canon_plats) if canon_plats else None
        try:
            raw = self._game_matrix.similar_games(int(game_id), n=n, allowed_game_ids=allowed)
        except KeyError:
            return []
        out = []
        for gid, sim in raw:
            g = self._by_id.get(gid)
            if not g:
                continue
            out.append(
                {
                    "game_id": g["game_id"],
                    "name": g["name"],
                    "release_year": g["release_year"],
                    "platforms": g["platforms"],
                    "case_format": g["primary_case_format"],
                    "cover_url": g["cover_url"],
                    "genres": g["genres"],
                    "critic_score": g["critic_score"],
                    "badges": g["badges"],
                    "similarity": round(float(sim), 4),
                }
            )
        return out

    def list_games(
        self,
        *,
        search: Optional[str] = None,
        platforms: Optional[Sequence[str]] = None,
        genres: Optional[Sequence[str]] = None,
        developer: Optional[str] = None,
        decade: Optional[int] = None,
        badge: Optional[str] = None,
        order: str = "most_rated",
        page: int = 1,
        page_size: int = 24,
    ) -> Dict[str, Any]:
        canon_plats = set(self.canonical_platforms(platforms)) if platforms else None
        canon_genres = {self.canonical_genre(g) for g in genres} if genres else None
        q = search.strip().lower() if search and search.strip() else None
        dev_q = developer.strip().lower() if developer and developer.strip() else None
        badge_q = badge.strip().lower() if badge and badge.strip() else None

        filtered: List[Dict[str, Any]] = []
        for g in self._catalogue_most_rated:
            if q and q not in g["name"].lower():
                continue
            if canon_plats and not any(p in canon_plats for p in g["platforms"]):
                continue
            if canon_genres and not any(gr in canon_genres for gr in g["genres"]):
                continue
            if dev_q and not any(dev_q in d.lower() for d in g["developers"]):
                continue
            if decade is not None:
                yr = g["release_year"]
                if yr is None or yr < decade or yr >= decade + 10:
                    continue
            if badge_q and not any(badge_q in b.lower() for b in g["badges"]):
                continue
            filtered.append(g)

        if order == "best_rated":
            filtered.sort(
                key=lambda g: (
                    -(g["total_score"] or 0.0) if g["total_rating_count"] >= self._min_popular_ratings else -1.0,
                    -g["total_rating_count"],
                    g["game_id"],
                )
            )
        elif order == "newest":
            filtered.sort(key=lambda g: (-(g["release_year"] or 0), -g["total_rating_count"], g["game_id"]))
        elif order == "oldest":
            filtered.sort(key=lambda g: (g["release_year"] or 9999, -g["total_rating_count"], g["game_id"]))
        elif order == "title":
            filtered.sort(key=lambda g: (g["name"].lower(), g["game_id"]))

        total = len(filtered)
        start = (page - 1) * page_size
        page_items = [
            {
                "game_id": g["game_id"],
                "name": g["name"],
                "release_year": g["release_year"],
                "platforms": g["platforms"],
                "case_format": g["primary_case_format"],
                "cover_url": g["cover_url"],
                "genres": g["genres"],
                "developers": g["developers"],
                "critic_score": g["critic_score"],
                "community_score": g["community_score"],
                "total_rating_count": g["total_rating_count"],
                "badges": g["badges"],
            }
            for g in filtered[start : start + page_size]
        ]
        return {
            "total": total,
            "page": page,
            "page_size": page_size,
            "games": page_items,
        }

    # ------------------------------------------------------------ onboarding
    def onboarding_games(
        self,
        *,
        n: int = 12,
        platforms: Optional[Sequence[str]] = None,
        genres: Optional[Sequence[str]] = None,
        exclude: Iterable[int] = (),
    ) -> List[Dict[str, Any]]:
        """Select recognizable iconic games tailored to the member's consoles and genres."""
        canon_plats = self.canonical_platforms(platforms)
        canon_genres = {self.canonical_genre(g) for g in genres} if genres else set()
        skip = {int(x) for x in exclude}
        plat_set = set(canon_plats)

        picks: List[Dict[str, Any]] = []
        seen_franchises: set[str] = set()

        def _collect(require_genre: bool, cap_franchise: bool) -> None:
            for g in self._catalogue_most_rated:
                if len(picks) >= n:
                    return
                gid = g["game_id"]
                if gid in skip:
                    continue
                if plat_set and not any(p in plat_set for p in g["platforms"]):
                    continue
                if require_genre and canon_genres and not any(gr in canon_genres for gr in g["genres"]):
                    continue
                fr = g["franchises"][0].lower() if g["franchises"] else None
                if cap_franchise and fr and fr in seen_franchises:
                    continue
                skip.add(gid)
                if fr:
                    seen_franchises.add(fr)
                matched_p = next((p for p in canon_plats if p in g["platforms"]), None)
                picks.append(
                    {
                        "game_id": gid,
                        "name": g["name"],
                        "release_year": g["release_year"],
                        "platforms": g["platforms"],
                        "case_format": default_case_format(g["platforms"], preferred=matched_p),
                        "cover_url": g["cover_url"],
                        "genres": g["genres"],
                        "developers": g["developers"],
                        "critic_score": g["critic_score"],
                        "badges": g["badges"],
                    }
                )

        # Pass 1: exact console + genre match with max 1 per franchise for broad taste signal.
        _collect(require_genre=True, cap_franchise=True)
        # Pass 2: relax genre if user picked niche combination.
        if len(picks) < n:
            _collect(require_genre=False, cap_franchise=True)
        # Pass 3: relax franchise cap if still short.
        if len(picks) < n:
            _collect(require_genre=False, cap_franchise=False)
        return picks

    # ------------------------------------------------------------ diary enrichment & stats
    def enrich_diary_record(self, rec: SavedGameRecord) -> Dict[str, Any]:
        g = self._by_id.get(rec.game_id) or {}
        plats = g.get("platforms") or ([rec.platform] if rec.platform else [])
        case_fmt = default_case_format(plats, preferred=rec.platform)
        return {
            "game_id": rec.game_id,
            "status": rec.status,
            "platform": rec.platform,
            "objective_score": rec.objective_score,
            "subjective_score": rec.subjective_score,
            "final_score": rec.final_score,
            "tier": rec.tier,
            "tagline": rec.tagline,
            "review": rec.review,
            "hours_played": rec.hours_played,
            "finished_at": rec.finished_at,
            "updated_at": rec.updated_at,
            "name": g.get("name"),
            "release_year": g.get("release_year"),
            "platforms": plats,
            "case_format": case_fmt,
            "cover_url": g.get("cover_url"),
            "genres": g.get("genres") or [],
            "developers": g.get("developers") or [],
            "critic_score": g.get("critic_score"),
            "badges": g.get("badges") or [],
        }

    def compute_user_stats(self, records: Sequence[SavedGameRecord]) -> Dict[str, Any]:
        status_counts = {s: 0 for s in VALID_STATUSES}
        tier_dist = {t: 0 for t in TIER_ORDER}
        finals: List[float] = []
        objs: List[float] = []
        subs: List[float] = []
        total_hours = 0.0

        by_console: Dict[str, List[SavedGameRecord]] = {}
        for rec in records:
            if rec.status in status_counts:
                status_counts[rec.status] += 1
            if rec.tier and rec.tier in tier_dist:
                tier_dist[rec.tier] += 1
            if rec.final_score is not None:
                finals.append(rec.final_score)
            if rec.objective_score is not None:
                objs.append(rec.objective_score)
            if rec.subjective_score is not None:
                subs.append(rec.subjective_score)
            if rec.hours_played is not None:
                total_hours += float(rec.hours_played)

            plat = rec.platform
            if not plat:
                g = self._by_id.get(rec.game_id)
                plat = g["platforms"][0] if g and g.get("platforms") else "PC"
            by_console.setdefault(plat, []).append(rec)

        consoles_out = []
        for code, items in by_console.items():
            spec = PLATFORM_BY_CODE.get(code)
            c_finals = [r.final_score for r in items if r.final_score is not None]
            c_objs = [r.objective_score for r in items if r.objective_score is not None]
            c_subs = [r.subjective_score for r in items if r.subjective_score is not None]
            c_hours = sum(float(r.hours_played or 0.0) for r in items)
            best_rec = max(
                (r for r in items if r.final_score is not None),
                key=lambda r: (r.final_score or -1.0, -(r.game_id)),
                default=None,
            )
            best_name = self._by_id.get(best_rec.game_id, {}).get("name") if best_rec else None
            consoles_out.append(
                {
                    "platform": code,
                    "platform_name": spec.name if spec else code,
                    "brand": spec.brand if spec else "Other",
                    "case_format": spec.case_format if spec else "pc_dvd",
                    "accent_hex": spec.accent_hex if spec else "#455A64",
                    "total_games": len(items),
                    "rated_games": len(c_finals),
                    "avg_final": round(sum(c_finals) / len(c_finals), 1) if c_finals else None,
                    "avg_objective": round(sum(c_objs) / len(c_objs), 1) if c_objs else None,
                    "avg_subjective": round(sum(c_subs) / len(c_subs), 1) if c_subs else None,
                    "hours_played": round(c_hours, 1),
                    "best_game_id": best_rec.game_id if best_rec else None,
                    "best_game_name": best_name,
                    "best_game_score": best_rec.final_score if best_rec else None,
                }
            )
        consoles_out.sort(key=lambda c: (-c["total_games"], -(c["avg_final"] or 0.0), c["platform"]))

        return {
            "total_games": len(records),
            "rated_games": len(finals),
            "status_counts": status_counts,
            "total_hours": round(total_hours, 1),
            "avg_final": round(sum(finals) / len(finals), 1) if finals else None,
            "avg_objective": round(sum(objs) / len(objs), 1) if objs else None,
            "avg_subjective": round(sum(subs) / len(subs), 1) if subs else None,
            "tier_distribution": tier_dist,
            "consoles": consoles_out,
        }

    def export_diary_csv(self, records: Sequence[SavedGameRecord]) -> str:
        buf = io.StringIO()
        fields = [
            "game_id",
            "name",
            "release_year",
            "status",
            "platform",
            "objective_score",
            "subjective_score",
            "final_score",
            "tier",
            "hours_played",
            "finished_at",
            "tagline",
            "review",
            "updated_at",
        ]
        writer = csv.DictWriter(buf, fieldnames=fields)
        writer.writeheader()
        for rec in records:
            enriched = self.enrich_diary_record(rec)
            writer.writerow({k: enriched.get(k) for k in fields})
        return buf.getvalue()
