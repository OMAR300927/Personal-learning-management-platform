from functools import lru_cache

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "Personal Learning Management Platform API"
    app_version: str = "0.1.0"
    environment: str = "development"
    api_prefix: str = "/api/v1"
    log_level: str = "INFO"
    database_url: str = "sqlite+aiosqlite:///./data/app.db"
    deletion_ledger_database_url: str = (
        "sqlite+aiosqlite:///./data/deletion-ledger.db"
    )
    clerk_jwt_issuer: str = ""
    clerk_jwks_url: str = ""
    clerk_authorized_parties: str = ""
    clerk_secret_key: str = ""
    cors_allowed_origins: str = "http://localhost:5173"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @model_validator(mode="after")
    def validate_deletion_ledger_database(self) -> "Settings":
        """Require deletion records to use a separately configured database."""
        if self.database_url == self.deletion_ledger_database_url:
            raise ValueError(
                "The deletion ledger database must differ from the application database"
            )

        return self

    @model_validator(mode="after")
    def normalize_async_postgresql_urls(self) -> "Settings":
        """Convert standard PostgreSQL URLs to SQLAlchemy asyncpg URLs."""
        for field_name in ("database_url", "deletion_ledger_database_url"):
            value = getattr(self, field_name)

            if value.startswith("postgres://"):
                value = f"postgresql+asyncpg://{value[len('postgres://'):]}"
                
            elif value.startswith("postgresql://"):
                value = f"postgresql+asyncpg://{value[len('postgresql://'):]}"
            setattr(self, field_name, value)

        if self.database_url == self.deletion_ledger_database_url:
            raise ValueError(
                "The deletion ledger database must differ from the application database"
            )

        return self

    def cors_origin_list(self) -> list[str]:
        """Return configured CORS origins as a normalized origin list."""
        return [
            origin.strip()
            for origin in self.cors_allowed_origins.split(",")
            if origin.strip()
        ]


@lru_cache
def get_settings() -> Settings:
    """Return the cached application settings loaded from environment variables."""
    return Settings()
