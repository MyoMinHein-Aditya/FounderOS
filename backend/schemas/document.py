from typing import Annotated

from pydantic import BaseModel, StringConstraints

from schemas.common import Id, LongText


class DocumentSave(BaseModel):
    startup_id: Id
    type: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)]
    content: LongText
