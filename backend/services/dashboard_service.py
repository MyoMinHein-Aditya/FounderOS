from datetime import date

from sqlalchemy.orm import Session

from models.calendar_event import CalendarEvent
from models.goal import Goal
from models.startup import Startup
from models.task import Task


class DashboardService:
    def __init__(self, db: Session):
        self.db = db

    def _owned(self, model, user_id: int, *columns):
        return (
            self.db.query(model, *columns)
            .join(Startup, model.startup_id == Startup.id)
            .filter(Startup.owner_id == user_id)
        )

    def get_stats(self, user_id: int) -> dict:
        goals = self._owned(Goal, user_id)
        tasks = self._owned(Task, user_id)

        recent = [{"id": g.id, "title": g.title, "status": g.status, "type": "goal"}
                  for g in goals.order_by(Goal.id.desc()).limit(5)]
        recent += [{"id": t.id, "title": t.title, "status": t.status, "type": "task"}
                   for t in tasks.order_by(Task.id.desc()).limit(5)]
        recent = sorted(recent, key=lambda x: x["id"], reverse=True)[:5]

        todos = [{"id": t.id, "title": t.title, "status": t.status}
                 for t in tasks.filter(Task.status == "Pending").order_by(Task.id.asc()).limit(5)]

        events = (
            self.db.query(CalendarEvent, Startup.name)
            .outerjoin(Startup, Startup.id == CalendarEvent.startup_id)
            .filter(CalendarEvent.user_id == user_id, CalendarEvent.date >= date.today().isoformat())
            .order_by(CalendarEvent.date.asc())
            .limit(3)
        )
        pending = (
            self._owned(Goal, user_id, Startup.name)
            .filter(Goal.status == "Pending")
            .order_by(Goal.id.asc())
            .limit(3)
        )

        return {
            "total_startups": self.db.query(Startup).filter(Startup.owner_id == user_id).count(),
            "total_goals": goals.count(),
            "completed_goals": goals.filter(Goal.status == "Completed").count(),
            "total_tasks": tasks.count(),
            "completed_tasks": tasks.filter(Task.status == "Completed").count(),
            "recent_stuff": recent,
            "todos": todos,
            "pending_goals_list": [{"id": g.id, "title": g.title, "startup_name": name} for g, name in pending],
            "events_list": [{"id": e.id, "title": e.title, "date": e.date, "startup_name": name or "N/A"}
                            for e, name in events],
        }
