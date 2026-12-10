from typing import Annotated, Optional

from pydantic import BaseModel, Field, StringConstraints, field_validator

from schemas.common import Label, Money, Name, ShortText, Text, web_url


class StartupCreate(BaseModel):
    name: Name
    description: Text = ""
    stage: Label = ""
    industry: Label = ""


class StartupUpdate(BaseModel):
    name: Optional[Name] = None
    description: Optional[Text] = None
    stage: Optional[Label] = None
    industry: Optional[Label] = None
    revenue: Optional[Money] = None
    is_published: Optional[bool] = None
    logo_url: Optional[ShortText] = None
    website: Optional[ShortText] = None
    location: Optional[ShortText] = None
    founding_date: Optional[Annotated[str, StringConstraints(max_length=20)]] = None
    business_model: Optional[Text] = None
    team_size: Optional[Annotated[int, Field(ge=0, le=1_000_000)]] = None
    target_market: Optional[Text] = None
    customers: Optional[Text] = None
    funding_sought: Optional[Money] = None
    estimated_valuation: Optional[Money] = None
    pitch: Optional[Text] = None

    @field_validator("logo_url", "website")
    @classmethod
    def check_url(cls, value):
        return web_url(value)


class StartupResponse(BaseModel):
    id: int
    name: str
    description: str
    stage: str
    industry: str
    owner_id: int
    revenue: float
    is_published: bool
    logo_url: Optional[str] = None
    website: Optional[str] = None
    location: Optional[str] = None
    founding_date: Optional[str] = None
    business_model: Optional[str] = None
    team_size: Optional[int] = None
    target_market: Optional[str] = None
    customers: Optional[str] = None
    funding_sought: Optional[float] = None
    estimated_valuation: Optional[float] = None
    pitch: Optional[str] = None
    total_goals: int
    completed_goals: int
    total_tasks: int
    completed_tasks: int
    goal_pct: int
    task_pct: int
