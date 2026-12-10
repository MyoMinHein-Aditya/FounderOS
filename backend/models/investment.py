from sqlalchemy import Column, Float, ForeignKey, Integer

from database.base import Base, UTCDateTime, utcnow


class Investment(Base):
    __tablename__ = "investments"

    id = Column(Integer, primary_key=True, index=True)
    investor_id = Column(Integer, ForeignKey("users.id"), index=True)
    startup_id = Column(Integer, ForeignKey("startups.id"), index=True)
    amount = Column(Float, nullable=False)
    created_at = Column(UTCDateTime, default=utcnow)
