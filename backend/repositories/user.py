from typing import Optional

from sqlalchemy import func
from sqlalchemy.orm import Session

from models.users import User
from repositories.base import BaseRepository


class UserRepository(BaseRepository[User]):
    def __init__(self, db: Session):
        super().__init__(User, db)

    def get_by_email(self, email: str) -> Optional[User]:
        email = email.strip()
        # Exact match first so older accounts that differ only by case keep working.
        exact = self.db.query(User).filter(User.email == email).first()
        return exact or self.db.query(User).filter(func.lower(User.email) == email.lower()).first()
