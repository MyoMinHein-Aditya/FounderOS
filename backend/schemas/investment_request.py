from typing import Literal, Optional

from pydantic import BaseModel

from schemas.common import Id, PositiveMoney, Text


class InvestmentRequestCreate(BaseModel):
    startup_id: Id
    amount: PositiveMoney
    message: Optional[Text] = None


class InvestmentRequestDecision(BaseModel):
    status: Literal["accepted", "declined"]
