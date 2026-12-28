"""Pydantic v2 request and response schemas for the DOMINARIA REST API."""
from __future__ import annotations

import re
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field, field_validator, model_validator

from src.models.scoring import VALID_SCORE_BASIS, VALID_STATUSES

_USERNAME_RE = re.compile(r"^[A-Za-z0-9_.-]{3,32}$")
_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")

StatusLiteral = Literal["Pendiente", "Jugando", "Completado", "100%", "Abandonado"]
ScoreBasisLiteral = Literal["final", "subjective", "objective"]


# ------------------------------------------------------------------ auth & member card
class SignupRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=32)
    password: str = Field(..., min_length=6, max_length=128)
    display_name: Optional[str] = Field(default=None, max_length=64)
    card_style: str = Field(default="obsidian", max_length=32)
    avatar: str = Field(default="controller", max_length=32)

    @field_validator("username")
    @classmethod
    def _validate_username(cls, v: str) -> str:
        clean = v.strip()
        if not _USERNAME_RE.match(clean):
            raise ValueError("Username must be 3-32 chars (letters, digits, _, ., -).")
        return clean


class LoginRequest(BaseModel):
    username: str = Field(..., min_length=1, max_length=64)
    password: str = Field(..., min_length=1, max_length=128)


class DemoLoginRequest(BaseModel):
    demo_id: str = Field(..., min_length=1, max_length=64)


class CardUpdateRequest(BaseModel):
    display_name: Optional[str] = Field(default=None, max_length=64)
    card_style: Optional[str] = Field(default=None, max_length=32)
    avatar: Optional[str] = Field(default=None, max_length=32)
    tagline: Optional[str] = Field(default=None, max_length=255)


class PlatformsIn(BaseModel):
    platforms: List[str] = Field(default_factory=list)


class GenresIn(BaseModel):
    genres: List[str] = Field(default_factory=list)


class AuthUserOut(BaseModel):
    id: int
    username: str
    display_name: Optional[str] = None
    tagline: Optional[str] = None
    card_style: str
    avatar: str
    is_demo: bool = False
    member_no: Optional[str] = None
    since: Optional[str] = None


class AuthResponse(BaseModel):
    token: str
    user: AuthUserOut


class ProfileOut(AuthUserOut):
    owned_platforms: List[str] = Field(default_factory=list)
    favourite_genres: List[str] = Field(default_factory=list)
    n_games: int = 0
    n_rated: int = 0
    onboarding_target: int = 10


class DemoUserOut(BaseModel):
    demo_id: str
    display_name: str
    tagline: str = ""
    card_style: str
    avatar: str
    member_no: Optional[str] = None
    since: Optional[str] = None
    owned_platforms: List[str] = Field(default_factory=list)
    n_games: int = 0


class DemoUsersResponse(BaseModel):
    demo_users: List[DemoUserOut]


# ------------------------------------------------------------------ diary games (50/50)
class DiaryGameIn(BaseModel):
    status: StatusLiteral = "Completado"
    platform: Optional[str] = Field(default=None, max_length=32)
    objective_score: Optional[float] = Field(default=None, ge=0.0, le=100.0)
    subjective_score: Optional[float] = Field(default=None, ge=0.0, le=100.0)
    tagline: Optional[str] = Field(default=None, max_length=240)
    review: Optional[str] = Field(default=None, max_length=8000)
    hours_played: Optional[float] = Field(default=None, ge=0.0, le=20000.0)
    finished_at: Optional[str] = Field(default=None, max_length=10)

    @field_validator("finished_at")
    @classmethod
    def _validate_date(cls, v: Optional[str]) -> Optional[str]:
        if v is None or not v.strip():
            return None
        clean = v.strip()
        if not _DATE_RE.match(clean):
            raise ValueError("finished_at must follow YYYY-MM-DD format.")
        return clean

    @model_validator(mode="after")
    def _check_score_pair(self) -> "DiaryGameIn":
        if (self.objective_score is None) != (self.subjective_score is None):
            raise ValueError(
                "Send both objective_score and subjective_score (50/50 system), or leave both null."
            )
        return self


class DiaryGameOut(BaseModel):
    game_id: int
    status: str
    platform: Optional[str] = None
    objective_score: Optional[float] = None
    subjective_score: Optional[float] = None
    final_score: Optional[float] = None
    tier: Optional[str] = None
    tagline: Optional[str] = None
    review: Optional[str] = None
    hours_played: Optional[float] = None
    finished_at: Optional[str] = None
    updated_at: Optional[str] = None
    # Enriched catalog metadata for seamless shelf & diary rendering
    name: Optional[str] = None
    release_year: Optional[int] = None
    platforms: List[str] = Field(default_factory=list)
    case_format: Optional[str] = None
    cover_url: Optional[str] = None
    genres: List[str] = Field(default_factory=list)
    developers: List[str] = Field(default_factory=list)
    critic_score: Optional[float] = None
    badges: List[str] = Field(default_factory=list)


class SavedGamesResponse(BaseModel):
    games: List[DiaryGameOut]


# ------------------------------------------------------------------ recommendations
class InlineDiarySignal(BaseModel):
    game_id: int
    status: StatusLiteral = "Completado"
    objective_score: Optional[float] = Field(default=None, ge=0.0, le=100.0)
    subjective_score: Optional[float] = Field(default=None, ge=0.0, le=100.0)
    final_score: Optional[float] = Field(default=None, ge=0.0, le=100.0)


class RecommendRequest(BaseModel):
    n: int = Field(default=10, ge=1, le=50)
    platforms: Optional[List[str]] = None
    use_my_platforms: bool = True
    genre: Optional[str] = None
    mood: Optional[str] = None
    mode: Literal["discover", "backlog"] = "discover"
    score_basis: ScoreBasisLiteral = "final"
    diverse_franchises: bool = True
    games: Optional[List[InlineDiarySignal]] = None

    @model_validator(mode="after")
    def _validate_filters(self) -> "RecommendRequest":
        if self.genre and self.mood:
            raise ValueError("Send either 'genre' or 'mood', not both.")
        if self.score_basis not in VALID_SCORE_BASIS:
            raise ValueError(f"Invalid score_basis: {self.score_basis}")
        return self


class RecommendedGameOut(BaseModel):
    game_id: int
    name: str
    release_year: Optional[int] = None
    platforms: List[str] = Field(default_factory=list)
    case_format: str = "pc_dvd"
    cover_url: Optional[str] = None
    genres: List[str] = Field(default_factory=list)
    developers: List[str] = Field(default_factory=list)
    critic_score: Optional[float] = None
    community_score: Optional[float] = None
    badges: List[str] = Field(default_factory=list)
    youtube_video_id: Optional[str] = None
    score: float
    because_game_id: Optional[int] = None
    because_title: Optional[str] = None
    because_tier: Optional[str] = None
    because_text: Optional[str] = None


class RecommendResponse(BaseModel):
    mode: str
    score_basis: str
    personalized: bool
    platforms: List[str] = Field(default_factory=list)
    genre: Optional[str] = None
    mood: Optional[str] = None
    model_version: str = ""
    recommendations: List[RecommendedGameOut]


# ------------------------------------------------------------------ stats & catalog
class ConsoleStatOut(BaseModel):
    platform: str
    platform_name: str
    brand: str
    case_format: str
    accent_hex: str
    total_games: int
    rated_games: int
    avg_final: Optional[float] = None
    avg_objective: Optional[float] = None
    avg_subjective: Optional[float] = None
    hours_played: float = 0.0
    best_game_id: Optional[int] = None
    best_game_name: Optional[str] = None
    best_game_score: Optional[float] = None


class UserStatsOut(BaseModel):
    total_games: int
    rated_games: int
    status_counts: Dict[str, int]
    total_hours: float
    avg_final: Optional[float] = None
    avg_objective: Optional[float] = None
    avg_subjective: Optional[float] = None
    tier_distribution: Dict[str, int]
    consoles: List[ConsoleStatOut]


class SimilarGamesResponse(BaseModel):
    game_id: int
    similar: List[Dict[str, Any]]


assert len(VALID_STATUSES) == 5
