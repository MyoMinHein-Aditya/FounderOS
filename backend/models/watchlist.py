from sqlalchemy import Column, ForeignKey, Integer, UniqueConstraint

from database.base import Base, UTCDateTime, utcnow


class Watchlist(Base):
    __tablename__ = "watchlists"

    id = Column(Integer, primary_key=True)
    investor_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    startup_id = Column(Integer, ForeignKey("startups.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at = Column(UTCDateTime, default=utcnow)

    __table_args__ = (UniqueConstraint("investor_id", "startup_id", name="uq_watchlist_investor_startup"),)
