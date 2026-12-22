"""The FastAPI app: migrates and seeds the database on start, serves the API under /api."""

from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import APIRouter, Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse, PlainTextResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from . import config
from .auth import SigningKeyFinder, TokenVerifier, current_user
from .db import has_data, make_engine, migrate

# Anything bigger than this is refused before it is read. The largest real request, a deal
# or organization with 10,000 characters of notes, is far below it.
MAX_BODY_BYTES = 64 * 1024

# The API only answers requests addressed to this computer, plus the one hostname in the
# ALLOWED_HOSTS setting. Without this, a website could point its own hostname at 127.0.0.1
# (DNS rebinding) and read or change data as if it were the app. The Vite proxy forwards
# the browser's Host, which is one of these too.
ALLOWED_HOSTS = ["127.0.0.1", "localhost"]


def _plain_field(loc: tuple) -> str:
    parts = [str(p) for p in loc if p not in ("body", "query", "path")]
    return ".".join(parts) if parts else "request"


def _validation_message(exc: RequestValidationError) -> str:
    messages = []
    for error in exc.errors():
        field = _plain_field(tuple(error.get("loc", ())))
        if error.get("type") == "json_invalid":
            return "The request body isn't valid JSON."
        msg = str(error.get("msg", "is not valid"))
        msg = msg.removeprefix("Value error, ")
        messages.append(f"{field}: {msg}")
    return "; ".join(messages) or "The request isn't valid."


async def limit_body_size(request: Request, call_next):
    """Refuse a request body over MAX_BODY_BYTES before it is read."""
    length = request.headers.get("content-length")
    if length is not None:
        try:
            too_big = int(length) > MAX_BODY_BYTES
        except ValueError:
            return JSONResponse({"detail": "The Content-Length header isn't a number."}, status_code=400)
        if too_big:
            return JSONResponse({"detail": "The request is too large."}, status_code=413)
    elif request.method in ("POST", "PUT", "PATCH"):
        body = await request.body()
        if len(body) > MAX_BODY_BYTES:
            return JSONResponse({"detail": "The request is too large."}, status_code=413)
    return await call_next(request)


async def check_host(request: Request, call_next):
    """Answer only the hosts this app is meant to be reached by (R52)."""
    host = request.headers.get("host", "").split(":")[0].lower()
    extra = request.app.state.settings.allowed_host
    if host not in ALLOWED_HOSTS and host != extra:
        return PlainTextResponse("Invalid host header", status_code=400)
    return await call_next(request)


async def on_validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
    return JSONResponse({"detail": _validation_message(exc)}, status_code=422)


async def on_http_error(_request: Request, exc: StarletteHTTPException) -> JSONResponse:
    detail = exc.detail if isinstance(exc.detail, str) else "Something went wrong with that request."
    if exc.status_code == 404 and detail == "Not Found":
        detail = "Not found."
    if exc.status_code == 405:
        detail = "That method isn't allowed here."
    return JSONResponse({"detail": detail}, status_code=exc.status_code, headers=exc.headers)


def _api_router() -> APIRouter:
    api = APIRouter(prefix="/api")

    @api.get("/health")
    def health() -> dict:
        return {"status": "ok"}

    from .routers import activities, contacts, dashboard, deals, organizations, pipeline, search

    # Every other route needs a signed-in user (R65).
    signed_in = [Depends(current_user)]
    for module in (organizations, contacts, deals, activities, pipeline, dashboard, search):
        api.include_router(module.router, dependencies=signed_in)

    if config.test_reset_enabled():
        # Only the e2e web server sets ACCOUNTABLE_TEST_RESET=1.
        @api.post("/test/reset", dependencies=signed_in)
        def test_reset(request: Request) -> dict:
            from .seed import seed

            return seed(request.app.state.engine)

    return api


def _frontend_file(dist: Path, url_path: str) -> Path | None:
    """The built file for a URL path, or index.html so a reload on any page works (R79)."""
    requested = (dist / url_path.lstrip("/")).resolve()
    if requested.is_file() and requested.is_relative_to(dist.resolve()):
        return requested
    index = dist / "index.html"
    return index if index.is_file() else None


def _serve_frontend(app: FastAPI) -> None:
    """Answer what no route matches with the built frontend, except under /api, which stays a 404."""
    not_found = app.router.default

    async def serve(scope, receive, send) -> None:
        path = scope["path"]
        is_page = scope["type"] == "http" and scope["method"] in ("GET", "HEAD") and not path.startswith("/api")
        file = _frontend_file(app.state.settings.frontend_dist, path) if is_page else None
        if file is None:
            await not_found(scope, receive, send)
        else:
            await FileResponse(file)(scope, receive, send)

    app.router.default = serve


def create_app(
    db_file: Path | None = None,
    seed_if_empty: bool = True,
    settings: config.Settings | None = None,
    find_signing_key: SigningKeyFinder | None = None,
) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        # Read at start, not when this module is imported, so tests never need the real settings.
        app.state.settings = active = settings or config.load_settings()
        app.state.verifier = TokenVerifier(active.supabase_url, find_signing_key)
        engine = make_engine(db_file, active.database_url)
        migrate(engine)
        if seed_if_empty and not has_data(engine):
            from .seed import seed

            seed(engine)
        app.state.engine = engine
        yield
        engine.dispose()

    app = FastAPI(title="Accountable", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
    app.middleware("http")(limit_body_size)
    # Added last, so it runs first: a request for another host gets a 400 and nothing else.
    app.middleware("http")(check_host)
    app.exception_handler(RequestValidationError)(on_validation_error)
    app.exception_handler(StarletteHTTPException)(on_http_error)
    app.include_router(_api_router())
    _serve_frontend(app)
    return app


app = create_app()
