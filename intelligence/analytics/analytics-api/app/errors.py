from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse


class ReportValidationError(ValueError):
    """Raised when a report request has invalid range or bucket parameters."""


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(ReportValidationError)
    async def report_validation_error(
        request: Request, exc: ReportValidationError
    ) -> JSONResponse:
        return JSONResponse(status_code=422, content={"detail": str(exc)})
