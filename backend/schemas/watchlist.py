from pydantic import BaseModel

from schemas.common import Id


class WatchlistCreate(BaseModel):
    startup_id: Id
