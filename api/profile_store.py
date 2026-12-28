"""SQLAlchemy repository for DOMINARIA members, consoles, genres, and 50/50 game diary entries."""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable, List, Optional, Sequence

from sqlalchemy import Engine, delete, func, select
from sqlalchemy.orm import sessionmaker
from starlette.requests import Request

from api.auth import verify_signed_token
from api.db import (
    Session as DbSession,
    User,
    UserFavouriteGenre,
    UserGame,
    UserPlatform,
    create_db_engine,
    init_db,
)
from src.data.platforms import normalize_platform
from src.models.scoring import (
    VALID_STATUSES,
    clamp_score,
    compute_final_score,
    score_to_tier,
)

ONBOARDING_TARGET = 10
_UNSET = object()


@dataclass(frozen=True)
class Account:
    id: int
    username: str
    display_name: Optional[str] = None
    tagline: Optional[str] = None
    card_style: str = "obsidian"
    avatar: str = "controller"
    is_demo: bool = False
    member_no: Optional[str] = None
    since: Optional[str] = None


@dataclass(frozen=True)
class SavedGameRecord:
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


AccountProvider = Callable[[Request], Optional[Account]]


def _to_account(user: User) -> Account:
    return Account(
        id=int(user.id),
        username=user.username,
        display_name=user.display_name,
        tagline=user.tagline,
        card_style=user.card_style,
        avatar=user.avatar,
        is_demo=bool(user.is_demo),
        member_no=user.member_no,
        since=user.since,
    )


def _to_game_record(row: UserGame) -> SavedGameRecord:
    return SavedGameRecord(
        game_id=int(row.game_id),
        status=str(row.status),
        platform=row.platform,
        objective_score=row.objective_score,
        subjective_score=row.subjective_score,
        final_score=row.final_score,
        tier=row.tier,
        tagline=row.tagline,
        review=row.review,
        hours_played=row.hours_played,
        finished_at=row.finished_at,
        updated_at=row.updated_at.isoformat() if row.updated_at else None,
    )


def _current_month() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m")


def _clean_platforms(platforms: Sequence[str]) -> List[str]:
    out: List[str] = []
    for raw in platforms:
        code = normalize_platform(raw)
        if code and code not in out:
            out.append(code)
    return out


class ProfileStore:
    """Persistence facade over SQLite (local) or Supabase PostgreSQL (production)."""

    def __init__(
        self,
        database_url: str | Path | None = None,
        *,
        engine: Engine | None = None,
    ) -> None:
        self.engine = engine if engine is not None else create_db_engine(database_url)
        init_db(self.engine)
        self.session_factory = sessionmaker(bind=self.engine, expire_on_commit=False)

    # ------------------------------------------------------------ accounts
    @staticmethod
    def _next_member_no(db) -> str:
        numbers = [
            int(v)
            for v in db.scalars(select(User.member_no)).all()
            if v and str(v).isdigit()
        ]
        return f"{(max(numbers) if numbers else 0) + 1:04d}"

    def create_user(
        self,
        username: str,
        *,
        password_hash: str = "",
        display_name: Optional[str] = None,
        card_style: str = "obsidian",
        avatar: str = "controller",
        tagline: Optional[str] = None,
    ) -> Account:
        with self.session_factory() as db:
            user = User(
                username=username,
                password_hash=password_hash,
                display_name=display_name,
                tagline=tagline,
                card_style=card_style,
                avatar=avatar,
                member_no=self._next_member_no(db),
                since=_current_month(),
            )
            db.add(user)
            db.commit()
            db.refresh(user)
            return _to_account(user)

    def get_user_by_username(self, username: str) -> Optional[tuple[Account, str]]:
        with self.session_factory() as db:
            user = db.scalar(select(User).where(User.username == username))
            if user is None:
                return None
            return _to_account(user), user.password_hash

    def get_account(self, user_id: int) -> Optional[Account]:
        with self.session_factory() as db:
            user = db.get(User, user_id)
            return _to_account(user) if user is not None else None

    def update_card(
        self,
        user_id: int,
        *,
        display_name=_UNSET,
        card_style=_UNSET,
        avatar=_UNSET,
        tagline=_UNSET,
    ) -> Account:
        with self.session_factory() as db:
            user = db.get(User, user_id)
            if user is None:
                raise KeyError(f"User {user_id} not found")
            if display_name is not _UNSET:
                user.display_name = display_name
            if card_style is not _UNSET:
                user.card_style = card_style
            if avatar is not _UNSET:
                user.avatar = avatar
            if tagline is not _UNSET:
                user.tagline = tagline
            db.commit()
            db.refresh(user)
            return _to_account(user)

    # ------------------------------------------------------------ demo members
    def upsert_demo_user(
        self,
        demo_id: str,
        *,
        name: str,
        tagline: str = "",
        card_style: str = "obsidian",
        avatar: str = "controller",
        member_no: Optional[str] = None,
        since: Optional[str] = None,
        owned_platforms: Optional[Sequence[str]] = None,
        favourite_genres: Optional[Sequence[str]] = None,
        games: Optional[Sequence[dict]] = None,
    ) -> Account:
        with self.session_factory() as db:
            user = db.scalar(select(User).where(User.username == demo_id))
            if user is None:
                user = User(username=demo_id)
                db.add(user)
            user.password_hash = ""
            user.display_name = name
            user.tagline = tagline
            user.card_style = card_style
            user.avatar = avatar
            user.is_demo = True
            user.member_no = member_no
            user.since = since
            db.commit()
            db.refresh(user)
            account = _to_account(user)

            if games is not None:
                db.execute(delete(UserGame).where(UserGame.user_id == account.id))
                now = datetime.now(timezone.utc)
                for g in games:
                    obj = g.get("objective_score")
                    sub = g.get("subjective_score")
                    final = compute_final_score(obj, sub)
                    tier = score_to_tier(final)
                    plat = normalize_platform(g.get("platform")) if g.get("platform") else None
                    db.add(
                        UserGame(
                            user_id=account.id,
                            game_id=int(g["game_id"]),
                            status=str(g.get("status", "Completado")),
                            platform=plat,
                            objective_score=clamp_score(obj) if obj is not None else None,
                            subjective_score=clamp_score(sub) if sub is not None else None,
                            final_score=final,
                            tier=tier,
                            tagline=g.get("tagline"),
                            review=g.get("review"),
                            hours_played=g.get("hours_played"),
                            finished_at=g.get("finished_at"),
                            updated_at=now,
                        )
                    )
                db.commit()

        if owned_platforms is not None:
            self.set_platforms(account.id, list(owned_platforms))
        if favourite_genres is not None:
            self.set_genres(account.id, list(favourite_genres))
        return account

    def list_demo_users(self) -> List[Account]:
        with self.session_factory() as db:
            users = db.scalars(
                select(User)
                .where(User.is_demo.is_(True))
                .order_by(User.member_no.asc(), User.id.asc())
            ).all()
        return [_to_account(u) for u in users]

    def get_demo_user(self, demo_id: str) -> Optional[Account]:
        with self.session_factory() as db:
            user = db.scalar(
                select(User).where(User.username == demo_id, User.is_demo.is_(True))
            )
            return _to_account(user) if user is not None else None

    def remove_demo_users_except(self, keep: Sequence[str]) -> int:
        with self.session_factory() as db:
            old = db.scalars(
                select(User).where(User.is_demo.is_(True), User.username.not_in(list(keep)))
            ).all()
            for user in old:
                db.delete(user)
            db.commit()
            return len(old)

    # ------------------------------------------------------------ sessions
    def create_session(self, user_id: int, token: str) -> str:
        with self.session_factory() as db:
            db.add(DbSession(token=token, user_id=user_id))
            db.commit()
        return token

    def delete_session(self, token: str) -> None:
        with self.session_factory() as db:
            db.execute(delete(DbSession).where(DbSession.token == token))
            db.commit()

    def account_for_token(self, token: str) -> Optional[Account]:
        with self.session_factory() as db:
            user = db.scalar(
                select(User)
                .join(DbSession, DbSession.user_id == User.id)
                .where(DbSession.token == token)
            )
            return _to_account(user) if user is not None else None

    # ------------------------------------------------------------ platforms & genres
    def get_platforms(self, user_id: int) -> List[str]:
        with self.session_factory() as db:
            rows = db.scalars(
                select(UserPlatform.platform)
                .where(UserPlatform.user_id == user_id)
                .order_by(UserPlatform.position.asc())
            ).all()
        return [str(p) for p in rows]

    def set_platforms(self, user_id: int, platforms: Sequence[str]) -> List[str]:
        cleaned = _clean_platforms(platforms)
        with self.session_factory() as db:
            db.execute(delete(UserPlatform).where(UserPlatform.user_id == user_id))
            db.add_all(
                [
                    UserPlatform(user_id=user_id, platform=code, position=idx)
                    for idx, code in enumerate(cleaned)
                ]
            )
            db.commit()
        return cleaned

    def get_genres(self, user_id: int) -> List[str]:
        with self.session_factory() as db:
            rows = db.scalars(
                select(UserFavouriteGenre.genre)
                .where(UserFavouriteGenre.user_id == user_id)
                .order_by(UserFavouriteGenre.position.asc())
            ).all()
        return [str(g) for g in rows]

    def set_genres(self, user_id: int, genres: Sequence[str]) -> List[str]:
        cleaned: List[str] = []
        for g in genres:
            text = str(g).strip()
            if text and text not in cleaned:
                cleaned.append(text)
        with self.session_factory() as db:
            db.execute(
                delete(UserFavouriteGenre).where(UserFavouriteGenre.user_id == user_id)
            )
            db.add_all(
                [
                    UserFavouriteGenre(user_id=user_id, genre=g, position=idx)
                    for idx, g in enumerate(cleaned)
                ]
            )
            db.commit()
        return cleaned

    # ------------------------------------------------------------ diary games (50/50)
    def get_games(self, user_id: int) -> List[SavedGameRecord]:
        with self.session_factory() as db:
            rows = db.scalars(
                select(UserGame)
                .where(UserGame.user_id == user_id)
                .order_by(UserGame.updated_at.desc(), UserGame.game_id.asc())
            ).all()
        return [_to_game_record(r) for r in rows]

    def get_game(self, user_id: int, game_id: int) -> Optional[SavedGameRecord]:
        with self.session_factory() as db:
            row = db.get(UserGame, (user_id, int(game_id)))
            return _to_game_record(row) if row is not None else None

    def count_rated_games(self, user_id: int) -> int:
        with self.session_factory() as db:
            count = db.scalar(
                select(func.count())
                .select_from(UserGame)
                .where(UserGame.user_id == user_id, UserGame.final_score.is_not(None))
            )
        return int(count or 0)

    def upsert_game(
        self,
        user_id: int,
        game_id: int,
        *,
        status: str = "Completado",
        platform: Optional[str] = None,
        objective_score: Optional[float] = None,
        subjective_score: Optional[float] = None,
        tagline: Optional[str] = None,
        review: Optional[str] = None,
        hours_played: Optional[float] = None,
        finished_at: Optional[str] = None,
    ) -> SavedGameRecord:
        if status not in VALID_STATUSES:
            raise ValueError(f"Invalid status {status!r}; expected one of {VALID_STATUSES}")
        if hours_played is not None and float(hours_played) < 0:
            raise ValueError("hours_played must be >= 0")

        norm_plat = normalize_platform(platform) if platform else None
        if platform and not norm_plat:
            raise ValueError(f"Unknown platform {platform!r}")

        obj = clamp_score(objective_score, "objective_score") if objective_score is not None else None
        sub = clamp_score(subjective_score, "subjective_score") if subjective_score is not None else None
        if (obj is None) != (sub is None):
            raise ValueError(
                "Provide both objective_score and subjective_score (50/50 rating), or leave both empty."
            )
        final = compute_final_score(obj, sub)
        tier = score_to_tier(final)
        now = datetime.now(timezone.utc)

        with self.session_factory() as db:
            existing = db.get(UserGame, (user_id, int(game_id)))
            if existing is None:
                existing = UserGame(user_id=user_id, game_id=int(game_id))
                db.add(existing)
            existing.status = status
            existing.platform = norm_plat
            existing.objective_score = obj
            existing.subjective_score = sub
            existing.final_score = final
            existing.tier = tier
            existing.tagline = tagline.strip() if isinstance(tagline, str) and tagline.strip() else None
            existing.review = review.strip() if isinstance(review, str) and review.strip() else None
            existing.hours_played = round(float(hours_played), 1) if hours_played is not None else None
            existing.finished_at = finished_at.strip() if isinstance(finished_at, str) and finished_at.strip() else None
            existing.updated_at = now
            db.commit()
            db.refresh(existing)
            return _to_game_record(existing)

    def delete_game(self, user_id: int, game_id: int) -> None:
        with self.session_factory() as db:
            db.execute(
                delete(UserGame).where(
                    UserGame.user_id == user_id, UserGame.game_id == int(game_id)
                )
            )
            db.commit()


def bearer_token(request: Request) -> Optional[str]:
    header = request.headers.get("Authorization", "")
    if not header:
        return None
    scheme, _, token = header.partition(" ")
    if scheme.lower() != "bearer":
        return None
    cleaned = token.strip()
    return cleaned or None


def make_account_provider(store: ProfileStore) -> AccountProvider:
    def account_provider(request: Request) -> Optional[Account]:
        token = bearer_token(request)
        if token is None or not verify_signed_token(token):
            return None
        return store.account_for_token(token)

    return account_provider
