from typing import Literal

from pydantic import BaseModel, Field


class TeamCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)


class MemberAdd(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    role: Literal["Member"] = "Member"
