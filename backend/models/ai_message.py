from sqlalchemy import Column, Integer, String, ForeignKey
from database.base import Base, UTCDateTime, utcnow

class AIMessage(Base):
    __tablename__ = "ai_messages"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True)
    role = Column(String)
    content = Column(String)
    created_at = Column(UTCDateTime, default=utcnow)
