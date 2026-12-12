"""FastAPI application entry point and database lifecycle."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.database import Database
from app.models import Base
from app.routes.auth import router as auth_router
from app.routes.bookings import router as bookings_router
from app.routes.events import router as events_router
from app.services.tokens import JWTSettings


@asynccontextmanager
async def lifespan(application: FastAPI):
    application.state.jwt_settings = JWTSettings.from_environment()
    database = Database()
    try:
        Base.metadata.create_all(database.engine)
        application.state.database = database
        yield
    finally:
        database.dispose()


app = FastAPI(title="EventHub API", version="0.1.0", lifespan=lifespan)
app.include_router(auth_router)
app.include_router(events_router)
app.include_router(bookings_router)


@app.exception_handler(RequestValidationError)
async def validation_error_handler(_request: Request, exc: RequestValidationError) -> JSONResponse:
    # Never echo raw request values (particularly passwords) in error bodies.
    details = [
        {"loc": list(error["loc"]), "msg": error["msg"], "type": error["type"]}
        for error in exc.errors()
    ]
    return JSONResponse(status_code=422, content={"detail": details})
