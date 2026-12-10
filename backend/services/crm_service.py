from fastapi import HTTPException
from sqlalchemy.orm import Session

from models.crm import CRMLead
from repositories.crm import CRMRepository
from services.audit_log_service import record_audit
from utils.ownership import get_owned_startup


class CRMService:
    def __init__(self, repo: CRMRepository, db: Session):
        self.repo = repo
        self.db = db

    def create(self, user_id: int, startup_id: int, name: str, stage: str, amount: float) -> CRMLead:
        get_owned_startup(self.db, startup_id, user_id)
        lead = CRMLead(user_id=user_id, startup_id=startup_id, name=name, stage=stage, amount=amount)
        self.db.add(lead)
        self.db.flush()
        record_audit(self.db, user_id, "CREATE_LEAD", "CRMLead", lead.id, stage=stage, amount=amount)
        self.db.commit()
        self.db.refresh(lead)
        return lead

    def get_by_startup(self, user_id: int, startup_id: int) -> list:
        get_owned_startup(self.db, startup_id, user_id)
        return (
            self.db.query(CRMLead)
            .filter(CRMLead.user_id == user_id, CRMLead.startup_id == startup_id)
            .order_by(CRMLead.id.desc())
            .all()
        )

    def _get_owned(self, lead_id: int, user_id: int) -> CRMLead:
        lead = self.repo.get_by_id(lead_id)
        if not lead or lead.user_id != user_id:
            raise HTTPException(status_code=404, detail="Lead not found")
        return lead

    def update_stage(self, lead_id: int, user_id: int, stage: str) -> CRMLead:
        lead = self._get_owned(lead_id, user_id)
        previous = lead.stage
        lead.stage = stage
        record_audit(self.db, user_id, "UPDATE_LEAD_STAGE", "CRMLead", lead.id, previous=previous, stage=stage)
        self.db.commit()
        self.db.refresh(lead)
        return lead

    def delete(self, lead_id: int, user_id: int) -> bool:
        lead = self._get_owned(lead_id, user_id)
        self.db.delete(lead)
        record_audit(self.db, user_id, "DELETE_LEAD", "CRMLead", lead_id)
        self.db.commit()
        return True
