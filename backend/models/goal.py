from sqlalchemy import Column, ForeignKey, Integer, String
from sqlalchemy.orm import relationship

from database.base import Base


class Goal(Base):
    __tablename__ = "goals"
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    description = Column(String)
    status = Column(String, default="Pending")
    startup_id = Column(Integer, ForeignKey("startups.id", ondelete="CASCADE"), index=True)
    tasks = relationship("Task", backref="goal")
