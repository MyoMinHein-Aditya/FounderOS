from typing import Annotated

from pydantic import BaseModel, StringConstraints

from schemas.common import Id

Prompt = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=20_000)]


class ChatRequest(BaseModel):
    message: Prompt


class AnalystRequest(BaseModel):
    metrics_data: Prompt


class MeetingNotesRequest(BaseModel):
    notes_text: Prompt


class WriterRequest(BaseModel):
    doc_type: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)]
    startup_id: Id
