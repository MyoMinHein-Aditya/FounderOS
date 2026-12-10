from fastapi import HTTPException
from sqlalchemy.orm import Session

from models.calendar_event import CalendarEvent
from repositories.calendar import CalendarRepository
from services.audit_log_service import record_audit
from utils.ownership import get_owned_startup


class CalendarService:
    def __init__(self, repo: CalendarRepository, db: Session):
        self.repo = repo
        self.db = db

    def create(self, user_id: int, startup_id: int, title: str, description: str, date: str) -> CalendarEvent:
        get_owned_startup(self.db, startup_id, user_id)
        event = CalendarEvent(user_id=user_id, startup_id=startup_id, title=title,
                              description=description, date=date)
        self.db.add(event)
        self.db.flush()
        record_audit(self.db, user_id, "CREATE_EVENT", "CalendarEvent", event.id, title=title, date=date)
        self.db.commit()
        self.db.refresh(event)
        return event

    def get_by_startup(self, user_id: int, startup_id: int) -> list:
        get_owned_startup(self.db, startup_id, user_id)
        return (
            self.db.query(CalendarEvent)
            .filter(CalendarEvent.user_id == user_id, CalendarEvent.startup_id == startup_id)
            .order_by(CalendarEvent.date.asc())
            .all()
        )

    def delete(self, event_id: int, user_id: int) -> bool:
        event = self.repo.get_by_id(event_id)
        if not event or event.user_id != user_id:
            raise HTTPException(status_code=404, detail="Event not found")
        self.db.delete(event)
        record_audit(self.db, user_id, "DELETE_EVENT", "CalendarEvent", event_id)
        self.db.commit()
        return True
