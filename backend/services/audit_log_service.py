from sqlalchemy.orm import Session

from models.audit_log import AuditLog


def record_audit(db: Session, user_id: int, action: str, resource_type: str, resource_id: int, **details) -> AuditLog:
    """Add an audit row to the current transaction. The caller commits, so the
    action and its audit entry succeed or fail together. Never pass secrets or
    content bodies as details."""
    entry = AuditLog(user_id=user_id, action=action, resource_type=resource_type,
                     resource_id=resource_id, details=details or None)
    db.add(entry)
    return entry


class AuditLogService:
    def __init__(self, repo, db: Session):
        self.repo = repo
        self.db = db

    def get_logs_for_user(self, user_id: int, page: int = 1, limit: int = 50,
                          action: str = None, resource_type: str = None) -> list:
        logs = self.repo.get_by_user_id(user_id, page, limit, action, resource_type)
        return [{
            "id": log.id,
            "user_id": log.user_id,
            "action": log.action,
            "resource_type": log.resource_type,
            "resource_id": log.resource_id,
            "timestamp": log.timestamp,
            "metadata": log.details or {},
        } for log in logs]
