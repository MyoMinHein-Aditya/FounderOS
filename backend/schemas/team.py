from typing import Annotated, Literal

from pydantic import BaseModel, StringConstraints

from schemas.common import Name


class TeamCreate(BaseModel):
    name: Name


class MemberAdd(BaseModel):
    email: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=254)]
    role: Literal["Admin", "Member"] = "Member"
