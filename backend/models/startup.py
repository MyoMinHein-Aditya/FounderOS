from sqlalchemy import JSON, Boolean, Column, Float, ForeignKey, Integer, String, text

from database.base import Base


class Startup(Base):
    __tablename__ = "startups"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    description = Column(String)
    stage = Column(String)
    industry = Column(String)
    owner_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True)
    revenue = Column(Float, default=0.0, server_default=text("0"))
    stats = Column(JSON, nullable=True)
    # Investor listing profile. Private until the founder publishes.
    is_published = Column(Boolean, default=False, server_default=text("false"), nullable=False, index=True)
    logo_url = Column(String, nullable=True)
    website = Column(String, nullable=True)
    location = Column(String, nullable=True)
    founding_date = Column(String, nullable=True)
    business_model = Column(String, nullable=True)
    team_size = Column(Integer, nullable=True)
    target_market = Column(String, nullable=True)
    customers = Column(String, nullable=True)
    funding_sought = Column(Float, nullable=True)
    estimated_valuation = Column(Float, nullable=True)
    pitch = Column(String, nullable=True)
