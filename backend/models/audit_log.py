from sqlalchemy import JSON, Column, ForeignKey, Integer, String

from database.base import Base, UTCDateTime, utcnow


class AuditLog(Base):
    __tablename__ = "audit_logs"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), index=True)
    action = Column(String, nullable=False)
    resource_type = Column(String, nullable=False)
    resource_id = Column(Integer, nullable=False)
    timestamp = Column(UTCDateTime, default=utcnow)
    # Exposed by the API as "metadata" (reserved name on SQLAlchemy models).
    details = Column(JSON, nullable=True)
