from fastapi import HTTPException
from models.users import User
from repositories.user import UserRepository
from schemas.user import UserCreate, UserLogin
from utils.jwt_handler import create_access_token
from utils.security import hash_password, verify_password


class AuthService:
    def __init__(self, repo: UserRepository):
        self.repo = repo

    def register(self, data: UserCreate) -> User:
        if self.repo.get_by_email(data.email):
            raise HTTPException(status_code=400, detail="Email already registered")

        # Public registration must never allow a client to grant itself privileges.
        user = User(
            name=data.name.strip(),
            email=data.email.strip().lower(),
            password=hash_password(data.password),
            role="founder",
        )
        return self.repo.create(user)

    def login(self, data: UserLogin) -> dict:
        db_user = self.repo.get_by_email(data.email.strip().lower())
        if not db_user or not verify_password(data.password, db_user.password):
            raise HTTPException(status_code=401, detail="Invalid credentials")

        token = create_access_token({
            "sub": db_user.email,
            "user_id": db_user.id,
            "role": db_user.role,
        })
        return {"access_token": token, "token_type": "bearer"}

    def get_user_by_id(self, user_id: int) -> User:
        user = self.repo.get_by_id(user_id)
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        return user
