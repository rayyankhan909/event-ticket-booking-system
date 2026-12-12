from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.database import Base, SessionLocal, check_db_connection, engine, get_db
from app.core.exceptions import AppError, DatabaseConnectionError
from app.main import app


def test_settings_load_required_configuration() -> None:
    settings = get_settings()

    assert isinstance(settings, Settings)
    assert settings.database_url.startswith("postgresql+psycopg://")
    assert settings.test_database_url.startswith("postgresql+psycopg://")
    assert settings.jwt_secret_key
    assert settings.jwt_algorithm == "HS256"
    assert settings.access_token_expire_minutes > 0


def test_database_engine_connects_and_runs_select_one() -> None:
    assert engine is not None
    assert Base is not None

    with engine.connect() as conn:
        result = conn.execute(text("SELECT 1")).scalar_one()

    assert result == 1


def test_test_database_connects_and_runs_select_one() -> None:
    settings = get_settings()
    test_engine = create_engine(settings.test_database_url)
    try:
        with test_engine.connect() as conn:
            assert conn.execute(text("SELECT 1")).scalar_one() == 1
    finally:
        test_engine.dispose()


def test_get_db_yields_active_session_and_closes_cleanly() -> None:
    db_gen = get_db()
    session = next(db_gen)

    assert isinstance(session, Session)
    assert session.execute(text("SELECT 1")).scalar_one() == 1

    try:
        next(db_gen)
    except StopIteration:
        pass


def test_check_db_connection_succeeds_for_valid_session() -> None:
    with SessionLocal() as session:
        assert check_db_connection(session) is True


def test_check_db_connection_raises_custom_error_on_sqlalchemy_failure() -> None:
    class FailingSession:
        def execute(self, *_args, **_kwargs):
            raise SQLAlchemyError("connection failed")

    try:
        check_db_connection(FailingSession())  # type: ignore[arg-type]
        assert False, "Expected DatabaseConnectionError"
    except DatabaseConnectionError as exc:
        assert isinstance(exc, AppError)
        assert exc.status_code == 503


def test_api_health_endpoint_reports_connected_database() -> None:
    client = TestClient(app)
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "connected"}


def test_api_health_endpoint_returns_503_when_database_fails() -> None:
    class FailingSession:
        def execute(self, *_args, **_kwargs):
            raise SQLAlchemyError("db unavailable")

    def override_get_db():
        yield FailingSession()

    app.dependency_overrides[get_db] = override_get_db
    try:
        client = TestClient(app)
        response = client.get("/api/health")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 503
    assert response.json() == {"detail": "Database connection failed."}
