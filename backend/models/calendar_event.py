from sqlalchemy import Column, Integer, String
from database.base import Base, UTCDateTime, utcnow

class CalendarEvent(Base):
    __tablename__ = "calendar_events"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, index=True)
    startup_id = Column(Integer, index=True)
    title = Column(String)
    description = Column(String, nullable=True)
    date = Column(String)  # ISO Date String or simple date
    created_at = Column(UTCDateTime, default=utcnow)
