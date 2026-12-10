from sqlalchemy import Column, Float, ForeignKey, Index, Integer, String, text

from database.base import Base, UTCDateTime, utcnow


class InvestmentRequest(Base):
    __tablename__ = "investment_requests"

    id = Column(Integer, primary_key=True)
    investor_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    startup_id = Column(Integer, ForeignKey("startups.id", ondelete="CASCADE"), nullable=False, index=True)
    amount = Column(Float, nullable=False)
    message = Column(String, nullable=True)
    status = Column(String, nullable=False, default="pending")  # pending, accepted, declined
    created_at = Column(UTCDateTime, default=utcnow)
    responded_at = Column(UTCDateTime, nullable=True)

    __table_args__ = (
        # At most one open request per investor and startup.
        Index("uq_pending_investment_request", "investor_id", "startup_id", unique=True,
              sqlite_where=text("status = 'pending'"), postgresql_where=text("status = 'pending'")),
    )
