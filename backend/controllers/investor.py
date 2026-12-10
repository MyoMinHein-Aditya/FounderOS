from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from database.db import SessionLocal
from models import investment, startup, users
from utils.auth import get_current_user

router = APIRouter(prefix="/investor")


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


class InvestmentRequest(BaseModel):
    startup_id: int
    amount: float = Field(gt=0)


def require_investor(current_user: dict) -> int:
    if current_user.get("role") != "investor":
        raise HTTPException(status_code=403, detail="Only investors can access this feature")
    return int(current_user["user_id"])


@router.get("/founders")
def get_founders(
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    require_investor(current_user)
    founders = db.query(users.User).filter(users.User.role == "founder").all()
    results = []

    for founder in founders:
        founder_startups = db.query(startup.Startup).filter(
            startup.Startup.owner_id == founder.id
        ).all()
        for founder_startup in founder_startups:
            results.append({
                "founder_id": founder.id,
                "founder_name": founder.name,
                "startup_id": founder_startup.id,
                "startup_name": founder_startup.name,
                "startup_description": founder_startup.description,
                "startup_stage": founder_startup.stage,
                "startup_industry": founder_startup.industry,
                "revenue": founder_startup.revenue,
                "stats": founder_startup.stats,
            })

    return {"data": results}


@router.post("/invest")
def make_investment(
    request: InvestmentRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    investor_id = require_investor(current_user)
    target_startup = db.query(startup.Startup).filter(
        startup.Startup.id == request.startup_id
    ).first()
    if not target_startup:
        raise HTTPException(status_code=404, detail="Startup not found")

    new_investment = investment.Investment(
        investor_id=investor_id,
        startup_id=target_startup.id,
        amount=request.amount,
    )
    db.add(new_investment)
    db.commit()
    db.refresh(new_investment)

    return {
        "status": "success",
        "message": "Investment recorded successfully",
        "data": {"id": new_investment.id, "amount": new_investment.amount},
    }
