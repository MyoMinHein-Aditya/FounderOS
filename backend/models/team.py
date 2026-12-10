from sqlalchemy import Column, Integer, String
from database.base import Base, UTCDateTime, utcnow

class Team(Base):
    __tablename__ = "teams"
    id = Column(Integer, primary_key=True)
    name = Column(String)
    owner_id = Column(Integer, index=True)
    created_at = Column(UTCDateTime, default=utcnow)
