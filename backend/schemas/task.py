from pydantic import BaseModel

from schemas.common import Id, Name


class TaskCreate(BaseModel):
    title: Name
    startup_id: Id
    goal_id: Id
