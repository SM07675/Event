"""The application's trusted account roles."""

from typing import Literal, TypeGuard, get_args


UserRole = Literal["user", "admin"]


def is_valid_role(role: str) -> TypeGuard[UserRole]:
    """Reject unknown persisted roles without normalizing or elevating them."""
    return role in get_args(UserRole)
