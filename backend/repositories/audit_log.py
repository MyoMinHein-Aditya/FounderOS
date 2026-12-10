from typing import List

from sqlalchemy.orm import Session

from models.audit_log import AuditLog
from repositories.base import BaseRepository


class AuditLogRepository(BaseRepository[AuditLog]):
    def __init__(self, db: Session):
        super().__init__(AuditLog, db)

    def get_by_user_id(self, user_id: int, page: int = 1, limit: int = 50,
                       action: str = None, resource_type: str = None) -> List[AuditLog]:
        query = self.db.query(AuditLog).filter(AuditLog.user_id == user_id)
        if action:
            query = query.filter(AuditLog.action == action)
        if resource_type:
            query = query.filter(AuditLog.resource_type == resource_type)
        query = query.order_by(AuditLog.timestamp.desc(), AuditLog.id.desc())
        return query.offset((page - 1) * limit).limit(limit).all()
