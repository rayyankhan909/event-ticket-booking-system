from functools import lru_cache
from pathlib import Path

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]


def _normalize_postgres_url(value: str) -> str:
    cleaned = value.strip()
    if cleaned.startswith("postgres://"):
        return "postgresql+psycopg://" + cleaned[len("postgres://") :]
    if cleaned.startswith("postgresql://"):
        return "postgresql+psycopg://" + cleaned[len("postgresql://") :]
    return cleaned


class Settings(BaseSettings):
    """Application settings loaded from environment variables or backend/.env."""

    app_name: str = "OnShow Event Ticket Booking API"
    app_version: str = "1.0.0"
    database_url: str = Field(..., alias="DATABASE_URL")
    test_database_url: str = Field(default="", alias="TEST_DATABASE_URL")
    jwt_secret_key: str = Field(..., alias="JWT_SECRET_KEY")
    jwt_algorithm: str = Field(default="HS256", alias="JWT_ALGORITHM")
    access_token_expire_minutes: int = Field(default=60, alias="ACCESS_TOKEN_EXPIRE_MINUTES")
    seat_reservation_minutes: int = Field(default=10, alias="SEAT_RESERVATION_MINUTES")
    cors_origins: str = Field(default="http://localhost:5173", alias="CORS_ORIGINS")
    uploads_dir: str = Field(default=str(BACKEND_DIR / "uploads"), alias="UPLOADS_DIR")

    @field_validator("database_url", "test_database_url", mode="before")
    @classmethod
    def normalize_database_urls(cls, value: str | None) -> str:
        if not value:
            return ""
        return _normalize_postgres_url(str(value))

    model_config = SettingsConfigDict(
        env_file=str(BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def uploads_path(self) -> Path:
        return Path(self.uploads_dir)


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance."""
    return Settings()
