"""SQLAlchemy 2.x database engine and ORM schema for DOMINARIA.

Supports both:
  - Local development: SQLite (`sqlite:///var/dominaria.db`, zero config).
  - Permanent production: Supabase PostgreSQL (`DATABASE_URL=postgresql://...` via psycopg3).
"""
from __future__ import annotations

import os
import sqlite3
from datetime import datetime
from pathlib import Path
from typing import Optional

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Engine,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    create_engine,
    event,
    func,
)
from sqlalchemy.engine import make_url
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship
from sqlalchemy.pool import StaticPool

DEFAULT_SQLITE_PATH = Path("var/dominaria.db")


class Base(DeclarativeBase):
    """Base ORM declarative model."""


class User(Base):
    """Registered or demo DOMINARIA member."""

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    username: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    display_name: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    tagline: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    card_style: Mapped[str] = mapped_column(String(32), nullable=False, default="obsidian")
    avatar: Mapped[str] = mapped_column(String(32), nullable=False, default="controller")
    is_demo: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    member_no: Mapped[Optional[str]] = mapped_column(String(8), nullable=True)
    since: Mapped[Optional[str]] = mapped_column(String(7), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    sessions: Mapped[list["Session"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    platforms: Mapped[list["UserPlatform"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    favourite_genres: Mapped[list["UserFavouriteGenre"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    games: Mapped[list["UserGame"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )


class Session(Base):
    """HMAC-signed Bearer session token linked to a member."""

    __tablename__ = "sessions"

    token: Mapped[str] = mapped_column(String(128), primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    user: Mapped["User"] = relationship(back_populates="sessions")


class UserPlatform(Base):
    """Consoles / platforms owned by a user (always editable in profile & onboarding)."""

    __tablename__ = "user_platforms"

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    platform: Mapped[str] = mapped_column(String(16), primary_key=True)
    position: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    user: Mapped["User"] = relationship(back_populates="platforms")


class UserFavouriteGenre(Base):
    """Ordered favourite video game genres chosen by a user."""

    __tablename__ = "user_favourite_genres"

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    genre: Mapped[str] = mapped_column(String(64), primary_key=True)
    position: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    user: Mapped["User"] = relationship(back_populates="favourite_genres")


class UserGame(Base):
    """Personal gaming diary entry (50% Objective + 50% Subjective -> Final + Tier)."""

    __tablename__ = "user_games"
    __table_args__ = (
        CheckConstraint(
            "objective_score IS NULL OR (objective_score >= 0 AND objective_score <= 100)",
            name="ck_user_games_objective_range",
        ),
        CheckConstraint(
            "subjective_score IS NULL OR (subjective_score >= 0 AND subjective_score <= 100)",
            name="ck_user_games_subjective_range",
        ),
        CheckConstraint(
            "final_score IS NULL OR (final_score >= 0 AND final_score <= 100)",
            name="ck_user_games_final_range",
        ),
        CheckConstraint(
            "hours_played IS NULL OR hours_played >= 0",
            name="ck_user_games_hours_nonneg",
        ),
    )

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    game_id: Mapped[int] = mapped_column(Integer, primary_key=True)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="Completado")
    platform: Mapped[Optional[str]] = mapped_column(String(16), nullable=True)
    objective_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    subjective_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    final_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    tier: Mapped[Optional[str]] = mapped_column(String(4), nullable=True)
    tagline: Mapped[Optional[str]] = mapped_column(String(240), nullable=True)
    review: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    hours_played: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    finished_at: Mapped[Optional[str]] = mapped_column(String(10), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    user: Mapped["User"] = relationship(back_populates="games")


def resolve_database_url(database_url: str | Path | None = None) -> str:
    """Resolve DATABASE_URL, normalizing legacy `postgres://` URLs to psycopg3 `postgresql+psycopg://`."""
    if isinstance(database_url, Path):
        return f"sqlite:///{database_url.as_posix()}"
    raw = (
        database_url.strip()
        if database_url is not None
        else os.getenv("DATABASE_URL", "").strip()
    )
    if not raw:
        return f"sqlite:///{DEFAULT_SQLITE_PATH.as_posix()}"
    if raw.startswith("postgres://"):
        raw = "postgresql://" + raw[len("postgres://") :]
    if raw.startswith("postgresql://") and "+psycopg" not in raw:
        raw = "postgresql+psycopg://" + raw[len("postgresql://") :]
    if "://" not in raw:
        return f"sqlite:///{Path(raw).as_posix()}"
    return raw


def create_db_engine(database_url: str | Path | None = None) -> Engine:
    """Create a SQLAlchemy Engine for local SQLite or remote Supabase PostgreSQL."""
    url_str = resolve_database_url(database_url)
    url = make_url(url_str)

    if url.get_backend_name() == "sqlite":
        db_name = url.database
        if db_name in (None, "", ":memory:"):
            engine = create_engine(
                url_str,
                connect_args={"check_same_thread": False},
                poolclass=StaticPool,
            )
        else:
            Path(db_name).parent.mkdir(parents=True, exist_ok=True)
            engine = create_engine(
                url_str,
                connect_args={"check_same_thread": False},
            )

        @event.listens_for(engine, "connect")
        def _enable_sqlite_fk(dbapi_conn, _connection_record) -> None:
            if isinstance(dbapi_conn, sqlite3.Connection):
                cursor = dbapi_conn.cursor()
                cursor.execute("PRAGMA foreign_keys=ON")
                cursor.close()

        return engine

    # Supabase Transaction/Session pooler friendly engine settings.
    return create_engine(
        url_str,
        pool_pre_ping=True,
        pool_recycle=300,
    )


def init_db(engine: Engine) -> None:
    """Create all DOMINARIA tables if they do not exist yet."""
    Base.metadata.create_all(bind=engine)
