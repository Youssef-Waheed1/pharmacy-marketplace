from app.core.config import get_settings


def test_settings_read_from_environment(monkeypatch) -> None:
    monkeypatch.setenv("APP_ENV", "test")
    monkeypatch.setenv("DATABASE_URL", "postgresql+psycopg://u:p@db:5432/other")
    get_settings.cache_clear()
    try:
        settings = get_settings()
        assert settings.app_env == "test"
        assert settings.database_url == "postgresql+psycopg://u:p@db:5432/other"
    finally:
        get_settings.cache_clear()
