from typing import Literal

from pydantic import BaseModel

from schemas.common import Id, Money, Name

LeadStage = Literal["Lead", "Contacted", "Term Sheet", "Closed"]


class LeadCreate(BaseModel):
    startup_id: Id
    name: Name
    stage: LeadStage = "Lead"
    amount: Money = 0.0


class LeadStageUpdate(BaseModel):
    stage: LeadStage
