from fastapi import HTTPException
from sqlalchemy.orm import Session

from agents.task_agent import task_agent
from models.goal import Goal
from models.startup import Startup
from models.task import Task
from repositories.task import TaskRepository
from schemas.task import TaskCreate
from services.audit_log_service import record_audit
from services.startup_service import contains
from utils.ownership import get_owned_startup


class TaskService:
    def __init__(self, repo: TaskRepository, db: Session):
        self.repo = repo
        self.db = db

    def create(self, data: TaskCreate, owner_id: int) -> Task:
        get_owned_startup(self.db, data.startup_id, owner_id, status_code=403)
        goal = self.db.query(Goal).filter(Goal.id == data.goal_id, Goal.startup_id == data.startup_id).first()
        if not goal:
            raise HTTPException(status_code=400, detail="Goal not found for this startup")

        task = Task(title=data.title, startup_id=data.startup_id, goal_id=data.goal_id, status="Pending")
        self.db.add(task)
        self.db.flush()
        record_audit(self.db, owner_id, "CREATE_TASK", "Task", task.id, goal_id=task.goal_id, title=task.title)
        self.db.commit()
        self.db.refresh(task)
        return task

    def get_tasks_by_startup(self, startup_id: int, owner_id: int, search: str = None, status: str = None,
                             page: int = 1, limit: int = 100) -> list:
        get_owned_startup(self.db, startup_id, owner_id, status_code=403)
        query = self.db.query(Task).filter(Task.startup_id == startup_id)
        if search:
            query = query.filter(contains(Task.title, search))
        if status:
            query = query.filter(Task.status == status)
        return query.order_by(Task.id.asc()).offset((page - 1) * limit).limit(limit).all()

    def complete(self, task_id: int, owner_id: int) -> bool:
        task = (
            self.db.query(Task).join(Startup, Task.startup_id == Startup.id)
            .filter(Task.id == task_id, Startup.owner_id == owner_id).first()
        )
        if not task:
            raise HTTPException(status_code=404, detail="Task not found")
        if task.status != "Completed":
            task.status = "Completed"
            record_audit(self.db, owner_id, "COMPLETE_TASK", "Task", task.id, startup_id=task.startup_id)
            self.db.commit()
        return True

    def generate_from_goal(self, goal_id: int, owner_id: int) -> list:
        goal = (
            self.db.query(Goal).join(Startup, Goal.startup_id == Startup.id)
            .filter(Goal.id == goal_id, Startup.owner_id == owner_id).first()
        )
        if not goal:
            raise HTTPException(status_code=404, detail="Goal not found")

        goal_id, startup_id, goal_title = goal.id, goal.startup_id, goal.title
        self.db.commit()  # no connection held while the model answers
        result = task_agent.generate(goal_title)
        created_tasks = [
            Task(title=title, startup_id=startup_id, goal_id=goal_id, status="Pending")
            for title in result.get("tasks", [])
        ]
        self.db.add_all(created_tasks)
        record_audit(self.db, owner_id, "GENERATE_TASKS", "Goal", goal_id, count=len(created_tasks))
        self.db.commit()
        for task in created_tasks:
            self.db.refresh(task)
        return created_tasks
