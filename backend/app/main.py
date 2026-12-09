from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.api.router import router
from app.core.config import get_settings
from app.core.errors import register_error_handlers
from app.core.logging import configure_logging
from app.db.deletion_ledger import DeletionLedgerSessionFactory
from app.db.session import SessionFactory, engine
from app.services.account_deletion import replay_deletion_ledger


settings = get_settings()
configure_logging(settings.log_level)


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncGenerator[None, None]:
    """Replay deletion tombstones before allowing the API to serve requests."""
    async with (
        SessionFactory() as app_session,
        DeletionLedgerSessionFactory() as ledger_session,
    ):
        await replay_deletion_ledger(app_session, ledger_session)

    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list(),
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Accept", "Content-Type"],
)
register_error_handlers(app)
app.include_router(router, prefix=settings.api_prefix)


@app.get(
    "/health/db",
    tags=["health"],
    response_model=dict[str, str],
    responses={
        503: {
            "model": dict[str, str],
            "description": "Database connection failed",
        }
    },
)
async def database_health_check() -> dict[str, str] | JSONResponse:
    """Verify application database connectivity without requiring authentication."""
    try:
        async with engine.connect() as connection:
            await connection.execute(text("SELECT 1"))
    except SQLAlchemyError:
        return JSONResponse(
            status_code=503,
            content={"database": "disconnected"},
        )

    return {"database": "connected"}
