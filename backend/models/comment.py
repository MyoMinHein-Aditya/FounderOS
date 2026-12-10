from sqlalchemy import Column, Integer, String
from database.base import Base, UTCDateTime, utcnow

class Comment(Base):
    __tablename__ = "comments"
    id = Column(Integer, primary_key=True)
    task_id = Column(Integer, index=True)
    user_id = Column(Integer)
    username = Column(String)
    content = Column(String)
    created_at = Column(UTCDateTime, default=utcnow)
