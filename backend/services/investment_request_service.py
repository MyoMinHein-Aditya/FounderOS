from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from database.base import utcnow
from models.investment import Investment
from models.investment_request import InvestmentRequest
from models.notification import Notification
from models.startup import Startup
from models.users import User
from repositories.investment_request import InvestmentRequestRepository
from schemas.investment_request import InvestmentRequestCreate
from services.audit_log_service import record_audit

DUPLICATE = "You already have a pending request for this startup"


class InvestmentRequestService:
    def __init__(self, repo: InvestmentRequestRepository, db: Session):
        self.repo = repo
        self.db = db

    def create(self, investor_id: int, data: InvestmentRequestCreate) -> dict:
        startup = self.db.query(Startup).filter(Startup.id == data.startup_id, Startup.is_published.is_(True)).first()
        if not startup:
            raise HTTPException(status_code=404, detail="Startup not found or not published")
        if self.repo.get_pending(investor_id, startup.id):
            raise HTTPException(status_code=409, detail=DUPLICATE)

        request = InvestmentRequest(investor_id=investor_id, startup_id=startup.id,
                                    amount=data.amount, message=data.message, status="pending")
        self.db.add(request)
        try:
            self.db.flush()
        except IntegrityError:
            self.db.rollback()
            raise HTTPException(status_code=409, detail=DUPLICATE)
        record_audit(self.db, investor_id, "CREATE_INVESTMENT_REQUEST", "InvestmentRequest", request.id,
                     startup_id=startup.id, amount=data.amount)
        self.db.add(Notification(user_id=startup.owner_id,
                                 message=f"New investment request for {startup.name}", link="/startup"))
        self.db.commit()
        self.db.refresh(request)
        return self._format(request, startup.name)

    def list_by_investor(self, investor_id: int) -> list:
        rows = (
            self.db.query(InvestmentRequest, Startup.name)
            .join(Startup, Startup.id == InvestmentRequest.startup_id)
            .filter(InvestmentRequest.investor_id == investor_id)
            .order_by(InvestmentRequest.id.desc())
            .all()
        )
        return [self._format(request, name) for request, name in rows]

    def list_for_founder(self, owner_id: int) -> list:
        rows = (
            self.db.query(InvestmentRequest, Startup.name, User.name, User.email)
            .join(Startup, Startup.id == InvestmentRequest.startup_id)
            .join(User, User.id == InvestmentRequest.investor_id)
            .filter(Startup.owner_id == owner_id)
            .order_by(InvestmentRequest.id.desc())
            .all()
        )
        return [{**self._format(request, startup_name), "investor_name": name, "investor_email": email}
                for request, startup_name, name, email in rows]

    def respond(self, owner_id: int, request_id: int, status: str) -> dict:
        row = (
            self.db.query(InvestmentRequest, Startup.name)
            .join(Startup, Startup.id == InvestmentRequest.startup_id)
            .filter(InvestmentRequest.id == request_id, Startup.owner_id == owner_id)
            .first()
        )
        if not row:
            raise HTTPException(status_code=404, detail="Investment request not found")
        request, startup_name = row
        # Conditional update so two concurrent decisions cannot both succeed.
        updated = (
            self.db.query(InvestmentRequest)
            .filter(InvestmentRequest.id == request_id, InvestmentRequest.status == "pending")
            .update({"status": status, "responded_at": utcnow()}, synchronize_session=False)
        )
        if not updated:
            self.db.rollback()
            raise HTTPException(status_code=409, detail="This request has already been answered")
        if status == "accepted":
            self.db.add(Investment(investor_id=request.investor_id, startup_id=request.startup_id,
                                   amount=request.amount))
        action = "ACCEPT_INVESTMENT_REQUEST" if status == "accepted" else "DECLINE_INVESTMENT_REQUEST"
        record_audit(self.db, owner_id, action, "InvestmentRequest", request_id,
                     startup_id=request.startup_id, amount=request.amount)
        self.db.add(Notification(user_id=request.investor_id,
                                 message=f"Your investment request for {startup_name} was {status}",
                                 link="/investor"))
        self.db.commit()
        self.db.refresh(request)
        investor = self.db.get(User, request.investor_id)
        return {**self._format(request, startup_name),
                "investor_name": investor.name if investor else "N/A",
                "investor_email": investor.email if investor else ""}

    def _format(self, request: InvestmentRequest, startup_name: str) -> dict:
        return {
            "id": request.id,
            "startup_id": request.startup_id,
            "startup_name": startup_name,
            "amount": request.amount,
            "message": request.message or "",
            "status": request.status,
            "created_at": request.created_at,
        }
