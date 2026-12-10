from sqlalchemy import Column, Integer, String, Boolean
from database.base import Base, UTCDateTime, utcnow

class Notification(Base):
    __tablename__ = "notifications"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, index=True)
    message = Column(String)
    link = Column(String, nullable=True)
    read = Column(Boolean, default=False)
    created_at = Column(UTCDateTime, default=utcnow)
