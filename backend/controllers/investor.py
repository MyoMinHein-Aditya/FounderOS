from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from database.dependencies import get_db
from repositories.investment_request import InvestmentRequestRepository
from repositories.startup import StartupRepository
from repositories.watchlist import WatchlistRepository
from schemas.investment_request import InvestmentRequestCreate
from schemas.watchlist import WatchlistCreate
from services.investment_request_service import InvestmentRequestService
from services.startup_service import StartupService
from services.watchlist_service import WatchlistService
from utils.auth import get_current_user
from utils.role_guard import require_investor

router = APIRouter(prefix="/investor", dependencies=[Depends(require_investor)])


def _startups(db: Session) -> StartupService:
    return StartupService(StartupRepository(db), db)


def _watchlist(db: Session) -> WatchlistService:
    return WatchlistService(WatchlistRepository(db), db)


def _requests(db: Session) -> InvestmentRequestService:
    return InvestmentRequestService(InvestmentRequestRepository(db), db)


@router.get("/discover")
def discover_startups(
    search: Optional[str] = Query(None, max_length=100),
    industry: Optional[str] = Query(None, max_length=100),
    stage: Optional[str] = Query(None, max_length=100),
    sort_by: Literal["newest", "name", "revenue"] = "newest",
    page: int = Query(1, ge=1, le=100000),
    limit: int = Query(10, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return _startups(db).get_public_startups(
        current_user["user_id"], search, industry, stage, sort_by, page, limit
    )


@router.get("/filters")
def get_filters(db: Session = Depends(get_db)):
    return _startups(db).get_filters()


@router.get("/market")
def get_market(db: Session = Depends(get_db)):
    return _startups(db).get_market()


@router.get("/startup/{startup_id}")
def get_startup_detail(startup_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    detail = _startups(db).get_public_detail(current_user["user_id"], startup_id)
    if not detail:
        raise HTTPException(status_code=404, detail="Startup not found or not published")
    return detail


@router.post("/watchlist")
def add_to_watchlist(data: WatchlistCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    return _watchlist(db).add(current_user["user_id"], data.startup_id)


@router.delete("/watchlist/{startup_id}")
def remove_from_watchlist(startup_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    return _watchlist(db).remove(current_user["user_id"], startup_id)


@router.get("/watchlist")
def list_watchlist(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    return _startups(db).get_watchlisted(current_user["user_id"])


@router.post("/request")
def create_investment_request(
    data: InvestmentRequestCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)
):
    return _requests(db).create(current_user["user_id"], data)


@router.get("/requests")
def list_investment_requests(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    return _requests(db).list_by_investor(current_user["user_id"])
