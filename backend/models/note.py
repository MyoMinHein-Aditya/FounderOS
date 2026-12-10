from sqlalchemy import Column, Integer, String, Boolean
from database.base import Base, UTCDateTime, utcnow

class Note(Base):
    __tablename__ = "notes"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, index=True)
    startup_id = Column(Integer, index=True)
    title = Column(String)
    content = Column(String)
    tags = Column(String)
    is_pinned = Column(Boolean, default=False)
    created_at = Column(UTCDateTime, default=utcnow)
