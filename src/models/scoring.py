"""DOMINARIA 50/50 diary scoring, Tier calculation, and recommender signal weighting.

Spec v1.0:
  - Final Score = 0.50 * objective_score + 0.50 * subjective_score (0..100, rounded to 1 decimal).
  - Tiers mirror Tiziano's personal rubric:
      S+ (97-100), S (93-96.9), S- (90-92.9),
      A+ (87-89.9), A (83-86.9), A- (80-82.9),
      B (70-79.9), C (60-69.9), D (50-59.9), F (0-49.9).
  - Continuous recommendation signal:
      >= like_floor (65): positive weight rising linearly from 0.15 -> 1.00 at 100.
      <= dislike_ceiling (55): soft negative penalty down to -max_dislike_penalty (-0.35) at 0.
      (55, 65): neutral 0.0 (still excluded from new recommendations).
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Optional, Tuple

VALID_STATUSES = ("Pendiente", "Jugando", "Completado", "100%", "Abandonado")
VALID_SCORE_BASIS = ("final", "subjective", "objective")

TIERS: Tuple[Tuple[float, str], ...] = (
    (97.0, "S+"),
    (93.0, "S"),
    (90.0, "S-"),
    (87.0, "A+"),
    (83.0, "A"),
    (80.0, "A-"),
    (70.0, "B"),
    (60.0, "C"),
    (50.0, "D"),
    (0.0, "F"),
)

TIER_ORDER = tuple(label for _, label in TIERS)


@dataclass(frozen=True)
class SignalConfig:
    like_floor: float = 65.0
    dislike_ceiling: float = 55.0
    max_dislike_penalty: float = 0.35
    min_positive_weight: float = 0.15


def clamp_score(value: float, field_name: str = "score") -> float:
    """Validate that a score is finite and inside [0, 100]."""
    try:
        num = float(value)
    except (TypeError, ValueError) as exc:
        raise ValueError(f"{field_name} must be a number between 0 and 100") from exc
    if num != num or num < 0.0 or num > 100.0:
        raise ValueError(f"{field_name} must be between 0 and 100, got {value}")
    return round(num, 2)


def compute_final_score(
    objective_score: Optional[float],
    subjective_score: Optional[float],
    objective_weight: float = 0.50,
    subjective_weight: float = 0.50,
) -> Optional[float]:
    """Compute the 50/50 weighted final score on [0, 100].

    If only one of the two dimensions is supplied (e.g. partial draft), returns None
    until both dimensions are filled — keeping the 50/50 contract explicit.
    """
    if objective_score is None or subjective_score is None:
        return None
    obj = clamp_score(objective_score, "objective_score")
    sub = clamp_score(subjective_score, "subjective_score")
    total_w = objective_weight + subjective_weight
    if total_w <= 0:
        raise ValueError("Score weights must sum to a positive number")
    return round((obj * objective_weight + sub * subjective_weight) / total_w, 1)


def score_to_tier(final_score: Optional[float]) -> Optional[str]:
    """Map a 0..100 score onto its DOMINARIA Tier (S+ through F)."""
    if final_score is None:
        return None
    val = clamp_score(final_score, "final_score")
    for threshold, label in TIERS:
        if val >= threshold:
            return label
    return "F"


def select_basis_score(
    *,
    final_score: Optional[float] = None,
    objective_score: Optional[float] = None,
    subjective_score: Optional[float] = None,
    score_basis: str = "final",
) -> Optional[float]:
    """Pick the active 0..100 score for recommendation weighting."""
    if score_basis not in VALID_SCORE_BASIS:
        raise ValueError(f"Unknown score_basis {score_basis!r}; expected one of {VALID_SCORE_BASIS}")
    if score_basis == "subjective":
        if subjective_score is not None:
            return clamp_score(subjective_score, "subjective_score")
    elif score_basis == "objective":
        if objective_score is not None:
            return clamp_score(objective_score, "objective_score")
    if final_score is not None:
        return clamp_score(final_score, "final_score")
    return compute_final_score(objective_score, subjective_score)


def score_to_signal_weight(
    score: Optional[float],
    cfg: SignalConfig = SignalConfig(),
) -> float:
    """Convert a 0..100 score into a continuous item-item recommendation weight.

    - Scores >= like_floor (65): linear rise from 0.15 -> 1.00 at 100.
    - Scores <= dislike_ceiling (55): soft linear penalty from 0 -> -0.35 at 0.
    - Scores between 55 and 65: neutral 0.0 (excluded from recs, no push/pull).
    """
    if score is None:
        return 0.0
    val = clamp_score(score, "score")
    if val >= cfg.like_floor:
        span = max(100.0 - cfg.like_floor, 1e-6)
        frac = (val - cfg.like_floor) / span
        return round(cfg.min_positive_weight + (1.0 - cfg.min_positive_weight) * frac, 6)
    if val <= cfg.dislike_ceiling:
        span = max(cfg.dislike_ceiling, 1e-6)
        frac = (cfg.dislike_ceiling - val) / span
        return round(-cfg.max_dislike_penalty * frac, 6)
    return 0.0
