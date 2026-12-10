from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from database.dependencies import get_db
from models.users import User
from utils.jwt_handler import decode_access_token

security = HTTPBearer(auto_error=False)


def user_from_token(token: str, db: Session):
    """Resolve a token to the current database user; role always comes from the database."""
    payload = decode_access_token(token)
    if not payload or not isinstance(payload.get("user_id"), int):
        return None
    user = db.get(User, payload["user_id"])
    if not user:
        return None
    return {"user_id": user.id, "sub": user.email, "role": user.role or "founder"}


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    current_user = user_from_token(credentials.credentials, db) if credentials else None
    if not current_user:
        raise HTTPException(status_code=401, detail="Invalid Token")
    return current_user
