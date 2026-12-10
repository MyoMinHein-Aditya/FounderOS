from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from database.dependencies import get_db
from schemas.investment_request import InvestmentRequestDecision
from schemas.startup import StartupCreate, StartupResponse, StartupUpdate
from utils.auth import get_current_user
from utils.role_guard import require_founder
from services.investment_request_service import InvestmentRequestService
from services.startup_service import StartupService
from agents.analyst_agent import analyst_agent
from agents.strategy_agent import strategy_agent
from repositories.investment_request import InvestmentRequestRepository
from repositories.startup import StartupRepository
from typing import List

class StartupController:
    def __init__(self):
        self.router = APIRouter(prefix="/startup", tags=["Startup"], dependencies=[Depends(require_founder)])
        self.router.add_api_route("/create", self.create_startup, methods=["POST"])
        self.router.add_api_route("/get_startups", self.get_startups, methods=["GET"], response_model=List[StartupResponse])
        self.router.add_api_route("/{startup_id}/analyze", self.analyze_startup, methods=["GET"])
        self.router.add_api_route("/{startup_id}/strategy", self.strategy_startup, methods=["GET"])
        self.router.add_api_route("/investment-requests", self.get_investment_requests, methods=["GET"])
        self.router.add_api_route("/investment-requests/{request_id}", self.respond_to_request, methods=["PATCH"])
        self.router.add_api_route("/{startup_id}", self.update_startup, methods=["PATCH"], response_model=StartupResponse)

    def _get_service(self, db: Session) -> StartupService:
        repo = StartupRepository(db)
        return StartupService(repo, db)

    def create_startup(self, startup: StartupCreate, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
        service = self._get_service(db)
        new_startup = service.create(startup, current_user["user_id"])
        return {"message": "Startup Created", "startup_id": new_startup.id}

    def get_startups(self, search: str = None, page: int = Query(1, ge=1, le=100000), limit: int = Query(100, ge=1, le=100), db: Session = Depends(get_db), current_user = Depends(get_current_user)):
        service = self._get_service(db)
        return service.get_all_by_owner(current_user["user_id"], search, page, limit)

    def update_startup(self, startup_id: int, startup: StartupUpdate, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
        service = self._get_service(db)
        return service.update(startup_id, current_user["user_id"], startup)

    def _get_request_service(self, db: Session) -> InvestmentRequestService:
        return InvestmentRequestService(InvestmentRequestRepository(db), db)

    def get_investment_requests(self, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
        return self._get_request_service(db).list_for_founder(current_user["user_id"])

    def respond_to_request(self, request_id: int, decision: InvestmentRequestDecision, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
        return self._get_request_service(db).respond(current_user["user_id"], request_id, decision.status)

    def analyze_startup(self, startup_id: int, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
        service = self._get_service(db)
        data = service.compile_data(startup_id, current_user["user_id"])
        if not data:
            raise HTTPException(status_code=404, detail="Startup not found")
        db.commit()  # release the connection before the model call
        return {"analysis": analyst_agent.analyze(str(data))}

    def strategy_startup(self, startup_id: int, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
        service = self._get_service(db)
        data = service.compile_data(startup_id, current_user["user_id"])
        if not data:
            raise HTTPException(status_code=404, detail="Startup not found")
        db.commit()  # release the connection before the model call
        return {"strategy": strategy_agent.analyze(str(data))}

startup_controller = StartupController()
router = startup_controller.router
