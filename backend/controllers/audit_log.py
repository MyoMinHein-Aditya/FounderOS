from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from database.dependencies import get_db
from repositories.audit_log import AuditLogRepository
from services.audit_log_service import AuditLogService
from utils.auth import get_current_user

router = APIRouter(prefix="/audit", tags=["Audit Log"])


@router.get("/my_logs")
def get_my_audit_logs(
    page: int = Query(1, ge=1, le=100000),
    limit: int = Query(50, ge=1, le=100),
    action: Optional[str] = Query(None, max_length=60),
    resource_type: Optional[str] = Query(None, max_length=60),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    service = AuditLogService(AuditLogRepository(db), db)
    return service.get_logs_for_user(current_user["user_id"], page, limit, action, resource_type)
