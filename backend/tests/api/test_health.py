from typing import NoReturn

import httpx
import pytest
from sqlalchemy import exc
from sqlalchemy.ext.asyncio import create_async_engine

from app import main


@pytest.mark.asyncio
async def test_database_health_checks_connection_without_authentication(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Return connected after SELECT 1 succeeds on the configured engine."""
    engine = create_async_engine("sqlite+aiosqlite://")
    monkeypatch.setattr(main, "engine", engine)

    try:
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=main.app),
            base_url="http://test",
        ) as client:
            response = await client.get("/health/db")

        assert response.status_code == 200
        assert response.json() == {"database": "connected"}
    finally:
        await engine.dispose()


class FailingEngine:
    """Provide an engine-like object whose connection attempt fails."""

    def connect(self) -> NoReturn:
        """Raise a database exception when the health endpoint connects."""
        raise exc.SQLAlchemyError("database unavailable")


@pytest.mark.asyncio
async def test_database_health_returns_503_without_exposing_connection_details(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Return a sanitized disconnected response when SQLAlchemy cannot connect."""
    monkeypatch.setattr(main, "engine", FailingEngine())

    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=main.app),
        base_url="http://test",
    ) as client:
        response = await client.get("/health/db")

    assert response.status_code == 503
    assert response.json() == {"database": "disconnected"}
