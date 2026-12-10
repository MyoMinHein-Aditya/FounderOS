from fastapi import HTTPException
from sqlalchemy.orm import Session

from models.startup import Startup


def get_owned_startup(db: Session, startup_id: int, user_id: int, status_code: int = 404) -> Startup:
    startup = db.query(Startup).filter(Startup.id == startup_id, Startup.owner_id == user_id).first()
    if not startup:
        raise HTTPException(status_code=status_code, detail="Startup not found or not owned by user")
    return startup
