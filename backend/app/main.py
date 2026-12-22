import logging

from fastapi import FastAPI

from app.api.routes import (
    admin,
    auth,
    deals,
    health,
    inquiries,
    listing_files,
    listings,
    verifications,
    viewings,
)
from app.core.config import get_settings
from app.core.errors import register_error_handlers

logger = logging.getLogger(__name__)


def create_app() -> FastAPI:
    settings = get_settings()
    logging.basicConfig(
        level=settings.log_level.upper(),
        format="%(asctime)s %(levelname)s %(name)s %(message)s",
    )

    is_production = settings.app_env == "production"
    app = FastAPI(
        title=settings.app_name,
        docs_url=None if is_production else "/docs",
        redoc_url=None,
    )

    register_error_handlers(app)
    app.include_router(health.router)
    app.include_router(auth.router)
    app.include_router(verifications.router)
    app.include_router(listings.router)
    app.include_router(listing_files.router)
    app.include_router(inquiries.router)
    app.include_router(viewings.router)
    app.include_router(deals.router)
    app.include_router(admin.router)
    return app


app = create_app()
