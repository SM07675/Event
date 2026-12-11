"""Request validation and safe public response schemas."""

from datetime import datetime, timezone
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, SecretStr, StringConstraints, field_validator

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


NonBlankText = Annotated[str, StringConstraints(strict=True, strip_whitespace=True, min_length=1)]


class EventCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    event_code: NonBlankText
    name: NonBlankText
    venue: NonBlankText
    category: NonBlankText
    date_time: datetime
    ticket_price: Decimal = Field(ge=0, max_digits=12, decimal_places=2, allow_inf_nan=False)
    available_seats: int = Field(strict=True, ge=0, le=2**63 - 1)

    @field_validator("date_time", mode="before")
    @classmethod
    def require_date_and_time(cls, value):
        if not isinstance(value, datetime) and not (
            isinstance(value, str) and ("T" in value or " " in value)
        ):
            raise ValueError("Provide an ISO 8601 date and time")
        return value

    @field_validator("date_time")
    @classmethod
    def normalize_datetime(cls, value: datetime) -> datetime:
        # Interpret offset-free date/times as UTC; store all instants consistently.
        return value.replace(tzinfo=value.tzinfo or timezone.utc).astimezone(timezone.utc)


class EventResponse(EventCreateRequest):
    model_config = ConfigDict(from_attributes=True)

    id: int
