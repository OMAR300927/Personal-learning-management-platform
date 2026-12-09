from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings


async def test_database_session_uses_isolated_sqlite_database(
    db_session: AsyncSession,
) -> None:
    """Verify the test fixture can execute a query in isolated SQLite."""
    result = await db_session.execute(text("select 1"))

    assert result.scalar_one() == 1


def test_settings_normalize_managed_postgresql_urls() -> None:
    """Convert provider PostgreSQL URLs into asyncpg SQLAlchemy URLs."""
    settings = Settings(
        database_url="postgresql://app:secret@db.example/app",
        deletion_ledger_database_url="postgres://ledger:secret@db.example/ledger",
    )

    assert settings.database_url == (
        "postgresql+asyncpg://app:secret@db.example/app"
    )
    assert settings.deletion_ledger_database_url == (
        "postgresql+asyncpg://ledger:secret@db.example/ledger"
    )
