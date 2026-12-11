"""Shared application-state and bearer-authentication dependencies."""

from typing import Annotated

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select

from app.database import Database
from app.models import User
from app.roles import is_valid_role
from app.schemas import AuthenticatedUser
from app.services.tokens import InvalidTokenError, JWTSettings, decode_access_token


_bearer = HTTPBearer(auto_error=False)


def _permission_denied() -> HTTPException:
    return HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")


def get_database(request: Request) -> Database:
    return request.app.state.database


def get_jwt_settings(request: Request) -> JWTSettings:
    return request.app.state.jwt_settings


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
    database: Annotated[Database, Depends(get_database)],
    settings: Annotated[JWTSettings, Depends(get_jwt_settings)],
) -> AuthenticatedUser:
    """Resolve a verified bearer subject to its current safe database identity."""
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

    # Reject corrupted or unknown persisted roles before constructing the
    # public identity. A valid signature alone cannot grant permissions.
    if not is_valid_role(user.role):
        raise _permission_denied()

    return AuthenticatedUser(id=user.id, email=user.email, role=user.role)


def require_admin(user: Annotated[AuthenticatedUser, Depends(get_current_user)]) -> AuthenticatedUser:
    """Authorize only the current, trusted database administrator role."""
    if user.role != "admin":
        raise _permission_denied()
    return user
