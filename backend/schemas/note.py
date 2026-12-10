from pydantic import BaseModel

from schemas.common import Id, LongText, Name, ShortText


class NoteCreate(BaseModel):
    startup_id: Id
    title: Name
    content: LongText
    tags: ShortText = ""


class NoteUpdate(BaseModel):
    title: Name
    content: LongText
    tags: ShortText = ""
