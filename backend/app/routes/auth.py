"""Public registration/login and bearer-authenticated user identity."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select

from app.database import Database
from app.models import User
from app.schemas import AuthenticatedUser, LoginRequest, LoginResponse, RegisteredUser, RegistrationRequest
from app.services.login import InvalidCredentialsError, authenticate_user
from app.services.registration import DuplicateEmailError, register_user
from app.services.tokens import InvalidTokenError, JWTSettings, create_access_token, decode_access_token


router = APIRouter(prefix="/api/auth", tags=["Authentication"])
_bearer = HTTPBearer(auto_error=False)


def get_database(request: Request) -> Database:
    return request.app.state.database


def get_jwt_settings(request: Request) -> JWTSettings:
    return request.app.state.jwt_settings


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
    database: Annotated[Database, Depends(get_database)],
    settings: Annotated[JWTSettings, Depends(get_jwt_settings)],
) -> AuthenticatedUser:
    try:
        if credentials is None:
            raise InvalidTokenError
        user_id = decode_access_token(credentials.credentials, settings)
        with database.session() as session:
            user = session.execute(
                select(User.id, User.email, User.role).where(User.id == user_id)
            ).one_or_none()
        if user is None:
            raise InvalidTokenError
    except InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing authentication token",
            headers={"WWW-Authenticate": "Bearer"},
        ) from None

    return AuthenticatedUser(id=user.id, email=user.email, role=user.role)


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
