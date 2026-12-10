from sqlalchemy import Column, Integer, String
from database.base import Base, UTCDateTime, utcnow

class TeamMember(Base):
    __tablename__ = "team_members"
    id = Column(Integer, primary_key=True)
    team_id = Column(Integer, index=True)
    user_id = Column(Integer, index=True)
    role = Column(String)  # Admin, Member
    created_at = Column(UTCDateTime, default=utcnow)
