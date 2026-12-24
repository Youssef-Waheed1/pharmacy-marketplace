from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
ENV_FILE = BACKEND_DIR / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=ENV_FILE,
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Pharmacy Marketplace API"
    app_env: str = "development"
    log_level: str = "INFO"
    database_url: str = (
        "postgresql+psycopg://pharmacy:pharmacy@localhost:5432/pharmacy_marketplace"
    )
    jwt_secret: str = "dev-only-secret-change-in-production-0123456789abcdef"
    storage_dir: str = "storage/private"
    # Supabase Storage (private bucket). When set, files go to Supabase instead of local disk.
    supabase_url: str = ""
    supabase_service_key: str = ""
    supabase_bucket: str = "pharmacy-files"
    # Comma-separated allowed CORS origins for the frontend (production domain).
    cors_origins: str = ""


@lru_cache
def get_settings() -> Settings:
    return Settings()
