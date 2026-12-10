import datetime

from pydantic import BaseModel

from schemas.common import Id, Name, Text


class EventCreate(BaseModel):
    startup_id: Id
    title: Name
    description: Text = ""
    date: datetime.date
