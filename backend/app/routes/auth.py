"""Public authentication routes. Login will be introduced in its own phase."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.database import Database
from app.schemas import RegisteredUser, RegistrationRequest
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
