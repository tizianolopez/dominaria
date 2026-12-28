"""Tests for DOMINARIA 50/50 Objective + Subjective scoring, Tiers, and signal weights."""
from __future__ import annotations

import pytest

from src.models.scoring import (
    compute_final_score,
    score_to_signal_weight,
    score_to_tier,
    select_basis_score,
)


def test_50_50_final_score_and_validation():
    assert compute_final_score(90, 100) == 95.0
    assert compute_final_score(85, 80) == 82.5
    assert compute_final_score(None, 80) is None
    assert compute_final_score(80, None) is None

    with pytest.raises(ValueError):
        compute_final_score(105, 80)
    with pytest.raises(ValueError):
        compute_final_score(80, -1)


def test_tier_boundaries_match_dominaria_rubric():
    assert score_to_tier(100) == "S+"
    assert score_to_tier(97) == "S+"
    assert score_to_tier(96.9) == "S"
    assert score_to_tier(93) == "S"
    assert score_to_tier(90) == "S-"
    assert score_to_tier(87) == "A+"
    assert score_to_tier(83) == "A"
    assert score_to_tier(80) == "A-"
    assert score_to_tier(75) == "B"
    assert score_to_tier(60) == "C"
    assert score_to_tier(50) == "D"
    assert score_to_tier(49.9) == "F"
    assert score_to_tier(0) == "F"
    assert score_to_tier(None) is None


def test_score_basis_selector():
    assert select_basis_score(objective_score=96, subjective_score=70, score_basis="final") == 83.0
    assert select_basis_score(objective_score=96, subjective_score=70, score_basis="objective") == 96.0
    assert select_basis_score(objective_score=96, subjective_score=70, score_basis="subjective") == 70.0


def test_continuous_signal_weighting_and_soft_dislike_penalty():
    w_s_plus = score_to_signal_weight(100.0)
    w_a = score_to_signal_weight(85.0)
    w_low_b = score_to_signal_weight(65.0)
    w_neutral = score_to_signal_weight(60.0)
    w_d = score_to_signal_weight(45.0)
    w_f = score_to_signal_weight(0.0)

    assert w_s_plus == pytest.approx(1.0)
    assert w_s_plus > w_a > w_low_b > 0.0
    assert w_neutral == 0.0
    assert w_f < w_d < 0.0
    assert w_f == pytest.approx(-0.35)
