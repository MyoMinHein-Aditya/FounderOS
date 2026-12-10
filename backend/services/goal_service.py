from fastapi import HTTPException
from sqlalchemy import or_
from sqlalchemy.orm import Session

from models.goal import Goal
from models.startup import Startup
from repositories.goal import GoalRepository
from schemas.goal import GoalCreate, GoalUpdate
from services.audit_log_service import record_audit
from services.startup_service import contains
from utils.ownership import get_owned_startup


class GoalService:
    def __init__(self, repo: GoalRepository, db: Session):
        self.repo = repo
        self.db = db

    def create(self, data: GoalCreate, owner_id: int) -> Goal:
        get_owned_startup(self.db, data.startup_id, owner_id, status_code=403)
        goal = Goal(title=data.title, description=data.description, startup_id=data.startup_id)
        self.db.add(goal)
        self.db.flush()
        record_audit(self.db, owner_id, "CREATE_GOAL", "Goal", goal.id, startup_id=goal.startup_id, title=goal.title)
        self.db.commit()
        self.db.refresh(goal)
        return goal

    def get_all_by_owner(self, owner_id: int, search: str = None, status: str = None, page: int = 1,
                         limit: int = 100, startup_id: int = None) -> list:
        query = self.db.query(Goal).join(Startup, Goal.startup_id == Startup.id).filter(Startup.owner_id == owner_id)
        if search:
            query = query.filter(or_(contains(Goal.title, search), contains(Goal.description, search)))
        if status:
            query = query.filter(Goal.status == status)
        if startup_id:
            query = query.filter(Goal.startup_id == startup_id)
        return query.order_by(Goal.id.asc()).offset((page - 1) * limit).limit(limit).all()

    def _get_owned(self, goal_id: int, owner_id: int) -> Goal:
        goal = (
            self.db.query(Goal).join(Startup, Goal.startup_id == Startup.id)
            .filter(Goal.id == goal_id, Startup.owner_id == owner_id).first()
        )
        if not goal:
            raise HTTPException(status_code=404, detail="Goal not found")
        return goal

    def update(self, goal_id: int, owner_id: int, data: GoalUpdate) -> Goal:
        goal = self._get_owned(goal_id, owner_id)
        changed = []
        for field, value in data.model_dump(exclude_unset=True).items():
            if value is not None and getattr(goal, field) != value:
                setattr(goal, field, value)
                changed.append(field)
        if changed:
            record_audit(self.db, owner_id, "UPDATE_GOAL", "Goal", goal.id, fields=sorted(changed))
        self.db.commit()
        self.db.refresh(goal)
        return goal

    def complete(self, goal_id: int, owner_id: int) -> bool:
        goal = self._get_owned(goal_id, owner_id)
        if goal.status != "Completed":
            goal.status = "Completed"
            record_audit(self.db, owner_id, "COMPLETE_GOAL", "Goal", goal.id, startup_id=goal.startup_id)
            self.db.commit()
        return True
