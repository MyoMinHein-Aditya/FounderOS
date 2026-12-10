from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, field_validator

from schemas.common import EMAIL_PATTERN, Name


class UserCreate(BaseModel):
    name: Name
    email: str
    password: str
    role: Literal["founder", "investor"] = "founder"

    @field_validator("email")
    @classmethod
    def check_email(cls, value: str) -> str:
        value = value.strip().lower()
        if len(value) > 254 or not EMAIL_PATTERN.match(value):
            raise ValueError("Invalid email address")
        return value

    @field_validator("password")
    @classmethod
    def check_password(cls, value: str) -> str:
        if len(value) < 6:
            raise ValueError("Password must be at least 6 characters")
        if len(value.encode("utf-8")) > 72:
            raise ValueError("Password must be at most 72 bytes")
        return value


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str
    role: Optional[str] = None


class UserLogin(BaseModel):
    email: str
    password: str
