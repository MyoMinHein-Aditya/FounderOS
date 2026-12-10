from typing import Optional

from sqlalchemy.orm import Session

from models.investment_request import InvestmentRequest
from repositories.base import BaseRepository


class InvestmentRequestRepository(BaseRepository[InvestmentRequest]):
    def __init__(self, db: Session):
        super().__init__(InvestmentRequest, db)

    def get_pending(self, investor_id: int, startup_id: int) -> Optional[InvestmentRequest]:
        return self.db.query(InvestmentRequest).filter(
            InvestmentRequest.investor_id == investor_id,
            InvestmentRequest.startup_id == startup_id,
            InvestmentRequest.status == "pending",
        ).first()
