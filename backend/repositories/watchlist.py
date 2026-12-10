from typing import Optional

from sqlalchemy.orm import Session

from models.watchlist import Watchlist
from repositories.base import BaseRepository


class WatchlistRepository(BaseRepository[Watchlist]):
    def __init__(self, db: Session):
        super().__init__(Watchlist, db)

    def get(self, investor_id: int, startup_id: int) -> Optional[Watchlist]:
        return self.db.query(Watchlist).filter(
            Watchlist.investor_id == investor_id, Watchlist.startup_id == startup_id
        ).first()
