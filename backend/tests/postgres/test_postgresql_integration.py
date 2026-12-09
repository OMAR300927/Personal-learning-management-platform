"""PostgreSQL-backed integration coverage for migrations and core persistence."""

import os
import subprocess
from collections.abc import AsyncIterator

import pytest
import pytest_asyncio
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine


POSTGRES_TEST_URL = os.getenv("TEST_POSTGRES_URL")
LEDGER_POSTGRES_TEST_URL = os.getenv("TEST_LEDGER_POSTGRES_URL")


@pytest_asyncio.fixture
async def postgresql_engine() -> AsyncIterator[AsyncEngine]:
    """Create an engine for an explicitly configured PostgreSQL test database."""
    if not POSTGRES_TEST_URL:
        pytest.skip("Set TEST_POSTGRES_URL to run PostgreSQL integration tests.")

    engine = create_async_engine(POSTGRES_TEST_URL, future=True)
    try:
        yield engine
    finally:
        await engine.dispose()


@pytest.mark.asyncio
async def test_clean_postgresql_migrations_and_core_writes(postgresql_engine: AsyncEngine) -> None:
    """Apply migrations and verify a core owner-scoped record chain on PostgreSQL."""
    if not POSTGRES_TEST_URL:
        pytest.skip("Set TEST_POSTGRES_URL to run PostgreSQL integration tests.")

    env = os.environ.copy()
    env["DATABASE_URL"] = POSTGRES_TEST_URL
    env["DELETION_LEDGER_DATABASE_URL"] = (
        LEDGER_POSTGRES_TEST_URL
        or "sqlite+aiosqlite:///./data/postgres-integration-ledger.db"
    )

    subprocess.run(
        ["uv", "run", "alembic", "upgrade", "head"],
        cwd=".",
        env=env,
        check=True,
    )

    async with postgresql_engine.begin() as connection:
        await connection.execute(
            text(
                "INSERT INTO users (clerk_subject, timezone) "
                "VALUES (:subject, :timezone)"
            ),
            {"subject": "postgres-integration-user", "timezone": "UTC"},
        )
        await connection.execute(
            text(
                "INSERT INTO learning_paths (user_id, title, position) "
                "VALUES (:subject, :title, :position)"
            ),
            {"subject": "postgres-integration-user", "title": "PostgreSQL", "position": 0},
        )
        path_id = await connection.scalar(
            text(
                "SELECT id FROM learning_paths "
                "WHERE user_id = :subject"
            ),
            {"subject": "postgres-integration-user"},
        )
        await connection.execute(
            text(
                "INSERT INTO stages (learning_path_id, user_id, title, position) "
                "VALUES (:path_id, :subject, :title, :position)"
            ),
            {
                "path_id": path_id,
                "subject": "postgres-integration-user",
                "title": "Core",
                "position": 0,
            },
        )
        stage_id = await connection.scalar(
            text(
                "SELECT id FROM stages "
                "WHERE learning_path_id = :path_id"
            ),
            {"path_id": path_id},
        )
        await connection.execute(
            text(
                "INSERT INTO tasks "
                "(learning_path_id, stage_id, user_id, title, position, status) "
                "VALUES (:path_id, :stage_id, :subject, :title, :position, :status)"
            ),
            {
                "path_id": path_id,
                "stage_id": stage_id,
                "subject": "postgres-integration-user",
                "title": "Verify migrations",
                "position": 0,
                "status": "In Progress",
            },
        )

    async with postgresql_engine.connect() as connection:
        task_count = await connection.scalar(
            text(
                "SELECT COUNT(*) FROM tasks "
                "WHERE user_id = :subject"
            ),
            {"subject": "postgres-integration-user"},
        )

    assert task_count == 1
