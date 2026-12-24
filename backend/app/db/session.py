from collections.abc import Generator

from sqlalchemy import Engine, create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import NullPool

from app.core.config import get_settings

_engine: Engine | None = None
_session_factory: sessionmaker[Session] | None = None


def get_engine() -> Engine:
    """Create the engine on first use so the app can start while the DB is down."""
    global _engine
    if _engine is None:
        settings = get_settings()
        connect_args: dict = {"prepare_threshold": 0}
        _engine = create_engine(
            settings.database_url,
            pool_pre_ping=True,
            poolclass=NullPool,
            connect_args=connect_args,
        )
    return _engine


def get_session_factory() -> sessionmaker[Session]:
    global _session_factory
    if _session_factory is None:
        _session_factory = sessionmaker(
            bind=get_engine(),
            autoflush=False,
            expire_on_commit=False,
        )
    return _session_factory


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency: one session per request, always closed at the end."""
    session = get_session_factory()()
    try:
        yield session
    finally:
        session.close()
