from typing import Optional

from pydantic import BaseModel, ConfigDict, field_validator

from schemas.common import Id, Name, Text


class GoalCreate(BaseModel):
    title: Name
    description: Text
    startup_id: Id


class GoalUpdate(BaseModel):
    title: Optional[Name] = None
    description: Optional[Text] = None


class GoalResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    description: str
    status: str
    startup_id: int

    @field_validator("description", mode="before")
    @classmethod
    def no_null(cls, value):
        return value or ""
