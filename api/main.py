"""DOMINARIA FastAPI backend + static web server.

Run locally:
    uvicorn api.main:app --reload
Open:
    http://127.0.0.1:8000/       (web app)
    http://127.0.0.1:8000/docs   (interactive API docs)
    http://127.0.0.1:8000/health (health & model status)
"""
from __future__ import annotations

import asyncio
from collections import OrderedDict
from contextlib import asynccontextmanager
import hashlib
import os
from pathlib import Path
from typing import Literal, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query, Request, Response
from fastapi.responses import PlainTextResponse
from fastapi.staticfiles import StaticFiles
import httpx
from sqlalchemy.exc import IntegrityError

from api.auth import create_signed_token, hash_password, verify_password
from api.profile_store import (
    Account,
    AccountProvider,
    ProfileStore,
    bearer_token,
    make_account_provider,
)
from api.schemas import (
    AuthResponse,
    AuthUserOut,
    CardUpdateRequest,
    DemoLoginRequest,
    DemoUserOut,
    DemoUsersResponse,
    DiaryGameIn,
    DiaryGameOut,
    GenresIn,
    LoginRequest,
    PlatformsIn,
    ProfileOut,
    RecommendRequest,
    RecommendResponse,
    SavedGamesResponse,
    SignupRequest,
    SimilarGamesResponse,
    UserStatsOut,
)
from api.seed import reset_demo_user, seed_demo_users, seed_path
from api.service import (
    DominariaService,
    GameNotFoundError,
    UnknownGenreError,
    UnknownMoodError,
    UnknownPlatformError,
)
from src.models.item_scoring import DiaryEntry
from src.models.scoring import TIERS, VALID_STATUSES

WEB_DIR = Path(__file__).resolve().parent.parent / "web"
COVER_ALLOWLIST_PREFIX = "https://images.igdb.com/igdb/image/upload/"
COVER_CACHE_DIR = Path(__file__).resolve().parent.parent / "var" / "cover_cache"
COVER_LRU_MAX = 256
COVER_CACHE_CONTROL = "public, max-age=31536000, immutable"


def _infer_image_media_type(data: bytes) -> str:
    """Infer image MIME type from file header magic bytes."""
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    if data.startswith((b"GIF87a", b"GIF89a")):
        return "image/gif"
    return "image/jpeg"


def _cover_etag(data: bytes) -> str:
    return f'"{hashlib.sha1(data).hexdigest()[:24]}"'


def _etag_matches(if_none_match: Optional[str], etag: str) -> bool:
    if not if_none_match:
        return False
    for raw in if_none_match.split(","):
        token = raw.strip()
        if token == "*":
            return True
        if token.startswith("W/"):
            token = token[2:].strip()
        if token == etag:
            return True
    return False


def _atomic_write_bytes(path: Path, data: bytes) -> None:
    """Atomically write bytes via a sibling temp file + os.replace."""
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.parent / f".{path.name}.{os.getpid()}.{id(data)}.tmp"
    try:
        with open(tmp, "wb") as fh:
            fh.write(data)
        os.replace(tmp, path)
    except OSError:
        try:
            tmp.unlink(missing_ok=True)
        except OSError:
            pass
        raise


def _auth_user_out(acc: Account) -> AuthUserOut:
    return AuthUserOut(
        id=acc.id,
        username=acc.username,
        display_name=acc.display_name,
        tagline=acc.tagline,
        card_style=acc.card_style,
        avatar=acc.avatar,
        is_demo=acc.is_demo,
        member_no=acc.member_no,
        since=acc.since,
    )


def create_app(
    *,
    service: Optional[DominariaService] = None,
    profile_store: Optional[ProfileStore] = None,
    account_provider: Optional[AccountProvider] = None,
    web_dir: Optional[Path | str] = WEB_DIR,
    seed_demo: Optional[bool] = None,
) -> FastAPI:
    """Create the DOMINARIA FastAPI application (supports test injection)."""

    def _store(request: Request) -> ProfileStore:
        st = getattr(request.app.state, "profile_store", None)
        if st is None:
            st = profile_store if profile_store is not None else ProfileStore()
            request.app.state.profile_store = st
        return st

    def _service(request: Request) -> DominariaService:
        return request.app.state.service

    def _account(request: Request) -> Optional[Account]:
        if account_provider is not None:
            return account_provider(request)
        return make_account_provider(_store(request))(request)

    def _require_account(request: Request) -> Account:
        acc = _account(request)
        if acc is None:
            raise HTTPException(status_code=401, detail="Inicia sesión o elige una tarjeta de socio.")
        return acc

    def _profile_out(store: ProfileStore, svc: DominariaService, acc: Account) -> ProfileOut:
        games = store.get_games(acc.id)
        rated_n = sum(1 for g in games if g.final_score is not None)
        return ProfileOut(
            **_auth_user_out(acc).model_dump(),
            owned_platforms=store.get_platforms(acc.id),
            favourite_genres=store.get_genres(acc.id),
            n_games=len(games),
            n_rated=rated_n,
            onboarding_target=svc.onboarding_target,
        )

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        load_dotenv()
        st = profile_store if profile_store is not None else ProfileStore()
        app.state.profile_store = st
        app.state.db_engine = st.engine
        should_seed = (profile_store is None) if seed_demo is None else seed_demo
        if should_seed and seed_path().is_file():
            seed_demo_users(st)
        app.state.service = service if service is not None else DominariaService.from_env()
        app.state.cover_cache_dir = COVER_CACHE_DIR
        app.state.cover_lru = OrderedDict()
        app.state.cover_inflight = {}
        app.state.cover_client = httpx.AsyncClient(
            timeout=12.0,
            follow_redirects=True,
            limits=httpx.Limits(max_connections=16, max_keepalive_connections=16),
        )
        try:
            yield
        finally:
            await app.state.cover_client.aclose()
            if profile_store is None:
                app.state.db_engine.dispose()

    app = FastAPI(
        title="DOMINARIA API",
        version="1.0.0",
        description="Tienda 3D, Recomendador Multiplataforma Híbrido y Diario de Videojuegos (50/50).",
        lifespan=lifespan,
    )

    # ------------------------------------------------------------ meta & health
    @app.get("/health")
    def health(request: Request) -> dict:
        svc = _service(request)
        return {
            "status": "ok",
            "project": "DOMINARIA",
            "model_version": svc.model_version,
            "n_games": svc.manifest.get("fusion_stats", {}).get("n_games"),
            "has_collaborative": svc.manifest.get("has_collaborative"),
            "created_at": svc.manifest.get("created_at"),
        }

    @app.get("/platforms")
    def list_platforms(request: Request) -> dict:
        return {"platforms": _service(request).platforms_meta}

    @app.get("/genres")
    def list_genres(request: Request) -> dict:
        return {"genres": _service(request).genres}

    @app.get("/moods")
    def list_moods(request: Request) -> dict:
        return {"moods": _service(request).moods}

    @app.get("/tiers")
    def list_tiers() -> dict:
        return {
            "tiers": [{"label": label, "min_score": thr} for thr, label in TIERS],
            "statuses": list(VALID_STATUSES),
        }

    # ------------------------------------------------------------ recommendations
    @app.post("/recommend", response_model=RecommendResponse)
    def recommend(request: Request, req: RecommendRequest) -> RecommendResponse:
        svc = _service(request)
        st = _store(request)
        acc = _account(request)

        entries: list[DiaryEntry] = []
        if acc is not None:
            for rec in st.get_games(acc.id):
                entries.append(
                    DiaryEntry(
                        game_id=rec.game_id,
                        status=rec.status,
                        objective_score=rec.objective_score,
                        subjective_score=rec.subjective_score,
                        final_score=rec.final_score,
                    )
                )
        for inline in req.games or []:
            entries.append(
                DiaryEntry(
                    game_id=inline.game_id,
                    status=inline.status,
                    objective_score=inline.objective_score,
                    subjective_score=inline.subjective_score,
                    final_score=inline.final_score,
                )
            )

        platforms = req.platforms
        if platforms is None and req.use_my_platforms and acc is not None:
            owned = st.get_platforms(acc.id)
            if owned:
                platforms = owned

        try:
            canon_plats = svc.canonical_platforms(platforms)
            canon_genre = svc.canonical_genre(req.genre) if req.genre else None
            canon_mood = svc.canonical_mood(req.mood) if req.mood else None
            personalized, recs = svc.recommend(
                entries=entries,
                n=req.n,
                platforms=canon_plats,
                genre=canon_genre,
                mood=canon_mood,
                mode=req.mode,
                score_basis=req.score_basis,
                diverse_franchises=req.diverse_franchises,
            )
        except UnknownPlatformError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
        except UnknownGenreError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
        except UnknownMoodError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc

        return RecommendResponse(
            mode=req.mode,
            score_basis=req.score_basis,
            personalized=personalized,
            platforms=canon_plats,
            genre=canon_genre,
            mood=canon_mood,
            model_version=svc.model_version,
            recommendations=recs,
        )

    # ------------------------------------------------------------ catalogue & onboarding
    @app.get("/games")
    def list_games(
        request: Request,
        search: Optional[str] = Query(default=None),
        platform: Optional[list[str]] = Query(default=None),
        genre: Optional[list[str]] = Query(default=None),
        developer: Optional[str] = Query(default=None),
        decade: Optional[int] = Query(default=None, multiple_of=10),
        badge: Optional[str] = Query(default=None),
        order: Literal["most_rated", "best_rated", "newest", "oldest", "title"] = "most_rated",
        page: int = Query(default=1, ge=1),
        page_size: int = Query(default=24, ge=1, le=100),
    ) -> dict:
        svc = _service(request)
        try:
            return svc.list_games(
                search=search,
                platforms=platform,
                genres=genre,
                developer=developer,
                decade=decade,
                badge=badge,
                order=order,
                page=page,
                page_size=page_size,
            )
        except (UnknownPlatformError, UnknownGenreError) as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc

    @app.get("/games/{game_id}")
    def get_game(request: Request, game_id: int) -> dict:
        svc = _service(request)
        try:
            game = svc.get_game(game_id)
        except GameNotFoundError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc

        acc = _account(request)
        my_entry = _store(request).get_game(acc.id, game_id) if acc is not None else None
        game["my_entry"] = (
            {
                "status": my_entry.status,
                "platform": my_entry.platform,
                "objective_score": my_entry.objective_score,
                "subjective_score": my_entry.subjective_score,
                "final_score": my_entry.final_score,
                "tier": my_entry.tier,
                "tagline": my_entry.tagline,
                "review": my_entry.review,
                "hours_played": my_entry.hours_played,
                "finished_at": my_entry.finished_at,
                "updated_at": my_entry.updated_at,
            }
            if my_entry
            else None
        )
        return game

    @app.get("/games/{game_id}/similar", response_model=SimilarGamesResponse)
    def similar_games(
        request: Request,
        game_id: int,
        n: int = Query(default=8, ge=1, le=30),
        platform: Optional[list[str]] = Query(default=None),
    ) -> SimilarGamesResponse:
        svc = _service(request)
        try:
            sims = svc.similar_games(game_id, n=n, platforms=platform)
        except GameNotFoundError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        except UnknownPlatformError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
        return SimilarGamesResponse(game_id=game_id, similar=sims)

    @app.get("/onboarding/games")
    def onboarding_games(
        request: Request,
        n: int = Query(default=12, ge=1, le=40),
        platform: Optional[list[str]] = Query(default=None),
        genre: Optional[list[str]] = Query(default=None),
        exclude: Optional[str] = Query(default=None),
    ) -> dict:
        svc = _service(request)
        st = _store(request)
        acc = _account(request)

        skip: set[int] = set()
        if exclude:
            for part in exclude.split(","):
                if part.strip().isdigit():
                    skip.add(int(part.strip()))
        chosen_platforms = platform
        chosen_genres = genre
        if acc is not None:
            for rec in st.get_games(acc.id):
                skip.add(rec.game_id)
            if not chosen_platforms:
                chosen_platforms = st.get_platforms(acc.id) or None
            if not chosen_genres:
                chosen_genres = st.get_genres(acc.id) or None

        try:
            games = svc.onboarding_games(
                n=n, platforms=chosen_platforms, genres=chosen_genres, exclude=skip
            )
        except (UnknownPlatformError, UnknownGenreError) as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
        return {"games": games}

    # ------------------------------------------------------------ auth & demo cards
    @app.get("/auth/demo-users", response_model=DemoUsersResponse)
    def demo_users(request: Request) -> DemoUsersResponse:
        st = _store(request)
        items = []
        for acc in st.list_demo_users():
            items.append(
                DemoUserOut(
                    demo_id=acc.username,
                    display_name=acc.display_name or acc.username,
                    tagline=acc.tagline or "",
                    card_style=acc.card_style,
                    avatar=acc.avatar,
                    member_no=acc.member_no,
                    since=acc.since,
                    owned_platforms=st.get_platforms(acc.id),
                    n_games=len(st.get_games(acc.id)),
                )
            )
        return DemoUsersResponse(demo_users=items)

    @app.post("/auth/demo", response_model=AuthResponse)
    def demo_login(request: Request, req: DemoLoginRequest) -> AuthResponse:
        st = _store(request)
        acc = st.get_demo_user(req.demo_id.strip())
        if acc is None:
            raise HTTPException(status_code=404, detail="Esa tarjeta demo no está en el mostrador.")
        token = create_signed_token(acc.id)
        st.create_session(acc.id, token)
        return AuthResponse(token=token, user=_auth_user_out(acc))

    @app.post("/auth/signup", response_model=AuthResponse, status_code=201)
    def signup(request: Request, req: SignupRequest) -> AuthResponse:
        st = _store(request)
        pw_hash = hash_password(req.password)
        try:
            acc = st.create_user(
                req.username,
                password_hash=pw_hash,
                display_name=req.display_name.strip() if req.display_name else None,
                card_style=req.card_style,
                avatar=req.avatar,
            )
        except IntegrityError as exc:
            raise HTTPException(status_code=409, detail="Ese nombre de usuario ya está en uso.") from exc
        token = create_signed_token(acc.id)
        st.create_session(acc.id, token)
        return AuthResponse(token=token, user=_auth_user_out(acc))

    @app.post("/auth/login", response_model=AuthResponse)
    def login(request: Request, req: LoginRequest) -> AuthResponse:
        st = _store(request)
        found = st.get_user_by_username(req.username.strip())
        if found is None:
            raise HTTPException(status_code=401, detail="Usuario o contraseña incorrectos.")
        acc, stored_hash = found
        if acc.is_demo or not verify_password(req.password, stored_hash):
            raise HTTPException(status_code=401, detail="Usuario o contraseña incorrectos.")
        token = create_signed_token(acc.id)
        st.create_session(acc.id, token)
        return AuthResponse(token=token, user=_auth_user_out(acc))

    @app.post("/auth/logout", status_code=204)
    def logout(request: Request) -> Response:
        st = _store(request)
        token = bearer_token(request)
        acc = _account(request)
        if token:
            st.delete_session(token)
        if acc is not None and acc.is_demo and seed_path().is_file():
            reset_demo_user(st, acc.username)
        return Response(status_code=204)

    # ------------------------------------------------------------ /me profile & diary
    @app.get("/me", response_model=ProfileOut)
    def me(request: Request) -> ProfileOut:
        acc = _require_account(request)
        return _profile_out(_store(request), _service(request), acc)

    @app.put("/me/card", response_model=ProfileOut)
    def update_card(request: Request, req: CardUpdateRequest) -> ProfileOut:
        acc = _require_account(request)
        st = _store(request)
        kwargs = {}
        if req.display_name is not None:
            kwargs["display_name"] = req.display_name.strip() or None
        if req.card_style is not None:
            kwargs["card_style"] = req.card_style.strip()
        if req.avatar is not None:
            kwargs["avatar"] = req.avatar.strip()
        if req.tagline is not None:
            kwargs["tagline"] = req.tagline.strip() or None
        updated = st.update_card(acc.id, **kwargs) if kwargs else acc
        return _profile_out(st, _service(request), updated)

    @app.put("/me/platforms")
    def set_platforms(request: Request, req: PlatformsIn) -> dict:
        acc = _require_account(request)
        svc = _service(request)
        try:
            canon = svc.canonical_platforms(req.platforms)
        except UnknownPlatformError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
        saved = _store(request).set_platforms(acc.id, canon)
        return {"owned_platforms": saved}

    @app.put("/me/genres")
    def set_genres(request: Request, req: GenresIn) -> dict:
        acc = _require_account(request)
        svc = _service(request)
        try:
            canon = [svc.canonical_genre(g) for g in req.genres]
        except UnknownGenreError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
        saved = _store(request).set_genres(acc.id, canon)
        return {"favourite_genres": saved}

    @app.get("/me/games", response_model=SavedGamesResponse)
    def my_games(
        request: Request,
        status: Optional[str] = Query(default=None),
        platform: Optional[str] = Query(default=None),
    ) -> SavedGamesResponse:
        acc = _require_account(request)
        svc = _service(request)
        records = _store(request).get_games(acc.id)
        if status:
            records = [r for r in records if r.status == status]
        if platform:
            try:
                norm_p = svc.canonical_platforms([platform])[0]
            except UnknownPlatformError as exc:
                raise HTTPException(status_code=422, detail=str(exc)) from exc
            records = [r for r in records if r.platform == norm_p]
        return SavedGamesResponse(games=[svc.enrich_diary_record(r) for r in records])

    @app.put("/me/games/{game_id}", response_model=DiaryGameOut)
    def upsert_my_game(request: Request, game_id: int, req: DiaryGameIn) -> DiaryGameOut:
        acc = _require_account(request)
        svc = _service(request)
        try:
            svc.get_game(game_id)
        except GameNotFoundError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        try:
            saved = _store(request).upsert_game(
                acc.id,
                game_id,
                status=req.status,
                platform=req.platform,
                objective_score=req.objective_score,
                subjective_score=req.subjective_score,
                tagline=req.tagline,
                review=req.review,
                hours_played=req.hours_played,
                finished_at=req.finished_at,
            )
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
        return DiaryGameOut(**svc.enrich_diary_record(saved))

    @app.delete("/me/games/{game_id}", status_code=204)
    def delete_my_game(request: Request, game_id: int) -> Response:
        acc = _require_account(request)
        _store(request).delete_game(acc.id, game_id)
        return Response(status_code=204)

    @app.get("/me/stats", response_model=UserStatsOut)
    def my_stats(request: Request) -> UserStatsOut:
        acc = _require_account(request)
        records = _store(request).get_games(acc.id)
        return UserStatsOut(**_service(request).compute_user_stats(records))

    @app.get("/me/export")
    def export_my_diary(
        request: Request,
        format: Literal["json", "csv"] = Query(default="json"),
    ):
        acc = _require_account(request)
        st = _store(request)
        svc = _service(request)
        records = st.get_games(acc.id)
        if format == "csv":
            csv_text = svc.export_diary_csv(records)
            return PlainTextResponse(
                content=csv_text,
                media_type="text/csv; charset=utf-8",
                headers={"Content-Disposition": f'attachment; filename="dominaria_{acc.username}.csv"'},
            )
        return {
            "project": "DOMINARIA",
            "username": acc.username,
            "display_name": acc.display_name,
            "owned_platforms": st.get_platforms(acc.id),
            "favourite_genres": st.get_genres(acc.id),
            "stats": svc.compute_user_stats(records),
            "games": [svc.enrich_diary_record(r) for r in records],
        }

    def _cover_lru_put(
        lru: OrderedDict[str, tuple[bytes, str, str]],
        key: str,
        entry: tuple[bytes, str, str],
    ) -> None:
        lru[key] = entry
        lru.move_to_end(key)
        while len(lru) > COVER_LRU_MAX:
            lru.popitem(last=False)

    def _cover_response(request: Request, content: bytes, media_type: str, etag: str) -> Response:
        headers = {"Cache-Control": COVER_CACHE_CONTROL, "ETag": etag}
        if _etag_matches(request.headers.get("if-none-match"), etag):
            return Response(status_code=304, headers=headers)
        return Response(content=content, media_type=media_type, headers=headers)

    @app.get("/api/cover-proxy")
    async def cover_proxy(request: Request, url: str = Query(..., min_length=10)) -> Response:
        """Async pooled IGDB cover proxy with RAM LRU, atomic disk cache, deduplication & ETag."""
        clean = url.strip()
        if not clean.startswith(COVER_ALLOWLIST_PREFIX):
            raise HTTPException(status_code=400, detail="Only IGDB cover URLs are allowed.")

        lru: Optional[OrderedDict[str, tuple[bytes, str, str]]] = getattr(
            request.app.state, "cover_lru", None
        )
        if lru is None:
            lru = OrderedDict()
            request.app.state.cover_lru = lru

        inflight: Optional[dict[str, asyncio.Future[tuple[bytes, str, str]]]] = getattr(
            request.app.state, "cover_inflight", None
        )
        if inflight is None:
            inflight = {}
            request.app.state.cover_inflight = inflight

        cache_dir: Path = getattr(request.app.state, "cover_cache_dir", COVER_CACHE_DIR)
        key = hashlib.sha1(clean.encode("utf-8")).hexdigest()

        # Tier 1: In-memory LRU hit
        cached = lru.get(key)
        if cached is not None:
            lru.move_to_end(key)
            return _cover_response(request, *cached)

        # Tier 2: Persistent disk cache hit (var/cover_cache/<sha1>.bin)
        disk_path = cache_dir / f"{key}.bin"
        if disk_path.is_file():
            try:
                disk_bytes = await asyncio.to_thread(disk_path.read_bytes)
                if disk_bytes:
                    entry = (disk_bytes, _infer_image_media_type(disk_bytes), _cover_etag(disk_bytes))
                    _cover_lru_put(lru, key, entry)
                    return _cover_response(request, *entry)
            except OSError:
                pass

        # Deduplicate concurrent upstream fetches for the same cover URL
        existing = inflight.get(key)
        if existing is not None:
            entry = await asyncio.shield(existing)
            return _cover_response(request, *entry)

        loop = asyncio.get_running_loop()
        fut: asyncio.Future[tuple[bytes, str, str]] = loop.create_future()
        inflight[key] = fut

        ephemeral_client: Optional[httpx.AsyncClient] = None
        try:
            client: Optional[httpx.AsyncClient] = getattr(request.app.state, "cover_client", None)
            if client is None:
                ephemeral_client = httpx.AsyncClient(timeout=12.0, follow_redirects=True)
                client = ephemeral_client

            upstream = await client.get(clean)
            upstream.raise_for_status()
            content = upstream.content
            media_type = _infer_image_media_type(content)
            etag = _cover_etag(content)
            entry = (content, media_type, etag)

            try:
                await asyncio.to_thread(_atomic_write_bytes, disk_path, content)
            except OSError:
                pass

            _cover_lru_put(lru, key, entry)
            if not fut.done():
                fut.set_result(entry)
            return _cover_response(request, *entry)
        except httpx.HTTPError as exc:
            err = HTTPException(status_code=502, detail="Could not fetch IGDB cover.")
            if not fut.done():
                fut.set_exception(err)
            raise err from exc
        except BaseException as exc:
            if not fut.done():
                fut.set_exception(exc)
            raise
        finally:
            if inflight.get(key) is fut:
                inflight.pop(key, None)
            if fut.done() and not fut.cancelled():
                try:
                    fut.exception()
                except Exception:
                    pass
            if ephemeral_client is not None:
                await ephemeral_client.aclose()

    # Mount static web directory at "/" whenever web/ exists.
    if web_dir is not None:
        wpath = Path(web_dir)
        if wpath.is_dir():
            app.mount("/", StaticFiles(directory=str(wpath), html=True), name="web")

    return app


app = create_app()
