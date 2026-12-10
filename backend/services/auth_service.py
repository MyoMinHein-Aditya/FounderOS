from fastapi import HTTPException

from models.users import User
from repositories.user import UserRepository
from schemas.user import UserCreate, UserLogin
from services.audit_log_service import record_audit
from utils.jwt_handler import create_access_token
from utils.security import hash_password, verify_password


class AuthService:
    def __init__(self, repo: UserRepository):
        self.repo = repo

    def register(self, data: UserCreate) -> User:
        if self.repo.get_by_email(data.email):
            raise HTTPException(status_code=400, detail="Email Already Registered")

        db = self.repo.db
        user = User(name=data.name, email=data.email, password=hash_password(data.password), role=data.role)
        db.add(user)
        db.flush()
        record_audit(db, user.id, "REGISTER", "User", user.id, role=user.role)
        db.commit()
        db.refresh(user)
        return user

    def login(self, data: UserLogin) -> dict:
        db = self.repo.db
        db_user = self.repo.get_by_email(data.email)
        if not db_user:
            raise HTTPException(status_code=401, detail="Invalid Credentials")
        if not verify_password(data.password, db_user.password):
            record_audit(db, db_user.id, "LOGIN_FAILED", "User", db_user.id)
            db.commit()
            raise HTTPException(status_code=401, detail="Invalid Credentials")

        token = create_access_token({"sub": db_user.email, "user_id": db_user.id, "role": db_user.role or "founder"})
        record_audit(db, db_user.id, "LOGIN", "User", db_user.id)
        db.commit()
        return {"access_token": token, "token_type": "bearer"}

    def get_user_by_id(self, user_id: int) -> User:
        user = self.repo.get_by_id(user_id)
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        return user
