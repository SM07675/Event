"""Public registration/login and bearer-authenticated user identity."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from app.database import Database
from app.dependencies import get_current_user, get_database, get_jwt_settings
from app.schemas import AuthenticatedUser, LoginRequest, LoginResponse, RegisteredUser, RegistrationRequest
from app.services.login import InvalidCredentialsError, authenticate_user
from app.services.registration import DuplicateEmailError, register_user
from app.services.tokens import JWTSettings, create_access_token


router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register", status_code=status.HTTP_201_CREATED, response_model=RegisteredUser)
def register(
    payload: RegistrationRequest, database: Annotated[Database, Depends(get_database)]
) -> RegisteredUser:
    try:
        return register_user(database, payload)
    except DuplicateEmailError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered") from None


@router.post("/login", response_model=LoginResponse)
def login(
    payload: LoginRequest,
    database: Annotated[Database, Depends(get_database)],
    settings: Annotated[JWTSettings, Depends(get_jwt_settings)],
) -> LoginResponse:
    try:
        user = authenticate_user(database, payload)
    except InvalidCredentialsError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password") from None

    return LoginResponse(**user.model_dump(), access_token=create_access_token(user.id, settings))


@router.get("/me", response_model=AuthenticatedUser)
def me(user: Annotated[AuthenticatedUser, Depends(get_current_user)]) -> AuthenticatedUser:
    return user
