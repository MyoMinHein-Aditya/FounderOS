from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from models.startup import Startup
from models.watchlist import Watchlist
from repositories.watchlist import WatchlistRepository
from services.audit_log_service import record_audit


class WatchlistService:
    def __init__(self, repo: WatchlistRepository, db: Session):
        self.repo = repo
        self.db = db

    def add(self, investor_id: int, startup_id: int) -> dict:
        startup = self.db.query(Startup).filter(Startup.id == startup_id, Startup.is_published.is_(True)).first()
        if not startup:
            raise HTTPException(status_code=404, detail="Startup not found or not published")
        if not self.repo.get(investor_id, startup_id):
            self.db.add(Watchlist(investor_id=investor_id, startup_id=startup_id))
            record_audit(self.db, investor_id, "ADD_WATCHLIST", "Startup", startup_id)
            try:
                self.db.commit()
            except IntegrityError:  # added by a concurrent request
                self.db.rollback()
        return {"message": "Added to watchlist", "startup_id": startup_id}

    def remove(self, investor_id: int, startup_id: int) -> dict:
        entry = self.repo.get(investor_id, startup_id)
        if not entry:
            raise HTTPException(status_code=404, detail="Startup is not in your watchlist")
        self.db.delete(entry)
        record_audit(self.db, investor_id, "REMOVE_WATCHLIST", "Startup", startup_id)
        self.db.commit()
        return {"message": "Removed from watchlist", "startup_id": startup_id}
