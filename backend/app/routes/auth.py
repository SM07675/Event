"""Public registration and credential-verification routes."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.database import Database
from app.schemas import AuthenticatedUser, LoginRequest, RegisteredUser, RegistrationRequest
from app.services.login import InvalidCredentialsError, authenticate_user
from app.services.registration import DuplicateEmailError, register_user


router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def get_database(request: Request) -> Database:
    return request.app.state.database


@router.post("/register", status_code=status.HTTP_201_CREATED, response_model=RegisteredUser)
def register(
    payload: RegistrationRequest, database: Annotated[Database, Depends(get_database)]
) -> RegisteredUser:
    try:
        return register_user(database, payload)
    except DuplicateEmailError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered") from None


@router.post("/login", response_model=AuthenticatedUser)
def login(
    payload: LoginRequest, database: Annotated[Database, Depends(get_database)]
) -> AuthenticatedUser:
    try:
        return authenticate_user(database, payload)
    except InvalidCredentialsError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password") from None
