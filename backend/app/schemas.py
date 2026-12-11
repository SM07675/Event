"""Request validation and safe public response schemas."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, SecretStr

from app.roles import UserRole


class RegistrationRequest(BaseModel):
    # Only email and password are client-controlled. Roles and other extra
    # fields are rejected instead of being mass-assigned to the user model.
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: SecretStr = Field(min_length=12, max_length=128)


class RegisteredUser(BaseModel):
    id: int
    email: str
    role: Literal["user"]


class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: SecretStr = Field(min_length=1, max_length=128)


class AuthenticatedUser(BaseModel):
    id: int
    email: str
    role: UserRole


class LoginResponse(AuthenticatedUser):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
