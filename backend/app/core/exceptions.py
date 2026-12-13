from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse


class AppError(Exception):
    """Base application exception mapped cleanly to an HTTP response."""

    def __init__(self, detail: str, status_code: int = 400) -> None:
        self.detail = detail
        self.status_code = status_code
        super().__init__(detail)


class DatabaseConnectionError(AppError):
    """Raised when the PostgreSQL database cannot be reached."""

    def __init__(self, detail: str = "Database connection failed.") -> None:
        super().__init__(detail=detail, status_code=503)


class UnauthorizedError(AppError):
    """Raised when authentication fails or credentials are missing/invalid."""

    def __init__(self, detail: str = "Could not validate credentials.") -> None:
        super().__init__(detail=detail, status_code=401)


class ForbiddenError(AppError):
    """Raised when an authenticated user lacks permission for an action."""

    def __init__(self, detail: str = "You do not have permission to perform this action.") -> None:
        super().__init__(detail=detail, status_code=403)


class NotFoundError(AppError):
    """Raised when a requested resource does not exist."""

    def __init__(self, detail: str = "Resource not found.") -> None:
        super().__init__(detail=detail, status_code=404)


class ConflictError(AppError):
    """Raised when an operation violates uniqueness, state, or capacity rules."""

    def __init__(self, detail: str) -> None:
        super().__init__(detail=detail, status_code=409)


class ValidationBusinessError(AppError):
    """Raised when a business validation rule fails."""

    def __init__(self, detail: str) -> None:
        super().__init__(detail=detail, status_code=422)


class PaymentFailedError(AppError):
    """Raised when a simulated or gateway payment fails to complete."""

    def __init__(self, detail: str = "Simulated demo payment failed.") -> None:
        super().__init__(detail=detail, status_code=402)


def register_exception_handlers(app: FastAPI) -> None:
    """Register centralized exception handlers on the FastAPI application."""

    @app.exception_handler(AppError)
    async def handle_app_error(_request: Request, exc: AppError) -> JSONResponse:
        headers = {"WWW-Authenticate": "Bearer"} if exc.status_code == 401 else None
        return JSONResponse(
            status_code=exc.status_code,
            content={"detail": exc.detail},
            headers=headers,
        )
