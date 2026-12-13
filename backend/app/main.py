from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import check_db_connection, get_db
from app.core.exceptions import register_exception_handlers
from app.routers import admin as admin_router
from app.routers import auth as auth_router
from app.routers import bookings as bookings_router
from app.routers import events as events_router
from app.routers import payments as payments_router
from app.routers import seats as seats_router


def create_app() -> FastAPI:
    """Create and configure the OnShow FastAPI application."""
    settings = get_settings()

    application = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="REST API for the OnShow Event Ticket Booking System.",
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    register_exception_handlers(application)
    application.include_router(auth_router.router)
    application.include_router(events_router.router)
    application.include_router(events_router.public_router)
    application.include_router(bookings_router.router)
    application.include_router(payments_router.router)
    application.include_router(seats_router.router)
    application.include_router(admin_router.router)

    uploads_root = settings.uploads_path
    (uploads_root / "events").mkdir(parents=True, exist_ok=True)
    application.mount("/uploads", StaticFiles(directory=str(uploads_root)), name="uploads")

    @application.get("/health", tags=["Health"])
    def health_check() -> dict[str, str]:
        return {"status": "ok"}

    @application.get("/api/health", tags=["Health"])
    def api_health_check(db: Session = Depends(get_db)) -> dict[str, str]:
        check_db_connection(db)
        return {"status": "ok", "database": "connected"}

    return application


app = create_app()
