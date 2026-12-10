from sqlalchemy import Column, Integer, String, Float
from database.base import Base, UTCDateTime, utcnow

class CRMLead(Base):
    __tablename__ = "crm_leads"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, index=True)
    startup_id = Column(Integer, index=True)
    name = Column(String)
    stage = Column(String)  # Lead, Contacted, Term Sheet, Closed
    amount = Column(Float, default=0.0)
    created_at = Column(UTCDateTime, default=utcnow)
