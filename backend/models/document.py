from sqlalchemy import Column, Integer, String
from database.base import Base, UTCDateTime, utcnow

class Document(Base):
    __tablename__ = "documents"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, index=True)
    startup_id = Column(Integer, index=True)
    type = Column(String)  # PRD, Pitch Deck, Canvas, Vision
    content = Column(String)
    created_at = Column(UTCDateTime, default=utcnow)
