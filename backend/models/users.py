from sqlalchemy import Column, Integer, String, text

from database.base import Base


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, unique=True, nullable=False)
    password = Column(String, nullable=False)
    role = Column(String, default="founder", server_default=text("'founder'"))
    current_workspace_id = Column(Integer, nullable=True)
