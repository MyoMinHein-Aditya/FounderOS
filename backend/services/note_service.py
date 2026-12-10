from fastapi import HTTPException
from sqlalchemy import func, literal, or_
from sqlalchemy.orm import Session

from models.note import Note
from repositories.note import NoteRepository
from services.audit_log_service import record_audit
from services.startup_service import contains
from utils.ownership import get_owned_startup


class NoteService:
    def __init__(self, repo: NoteRepository, db: Session):
        self.repo = repo
        self.db = db

    def create(self, user_id: int, startup_id: int, title: str, content: str, tags: str = "") -> Note:
        get_owned_startup(self.db, startup_id, user_id)
        note = Note(user_id=user_id, startup_id=startup_id, title=title, content=content, tags=tags)
        self.db.add(note)
        self.db.flush()
        record_audit(self.db, user_id, "CREATE_NOTE", "Note", note.id, startup_id=startup_id)
        self.db.commit()
        self.db.refresh(note)
        return note

    def get_by_startup(self, user_id: int, startup_id: int, search: str = None, tag: str = None,
                       page: int = 1, limit: int = 100) -> list:
        get_owned_startup(self.db, startup_id, user_id)
        query = self.db.query(Note).filter(Note.user_id == user_id, Note.startup_id == startup_id)
        if search:
            query = query.filter(or_(contains(Note.title, search), contains(Note.content, search)))
        if tag:
            # Tags are stored as a comma separated string; match whole tags only.
            joined = literal(",") + func.replace(func.coalesce(Note.tags, ""), " ", "") + literal(",")
            query = query.filter(contains(joined, f",{tag.replace(' ', '')},"))
        query = query.order_by(Note.is_pinned.desc(), Note.created_at.desc(), Note.id.desc())
        return query.offset((page - 1) * limit).limit(limit).all()

    def get_owned(self, note_id: int, user_id: int) -> Note:
        note = self.repo.get_by_id(note_id)
        if not note or note.user_id != user_id:
            raise HTTPException(status_code=404, detail="Note not found")
        return note

    def update(self, note_id: int, user_id: int, title: str = None, content: str = None, tags: str = None) -> Note:
        note = self.get_owned(note_id, user_id)
        if title:
            note.title = title
        if content is not None:
            note.content = content
        if tags is not None:
            note.tags = tags
        record_audit(self.db, user_id, "UPDATE_NOTE", "Note", note.id)
        self.db.commit()
        self.db.refresh(note)
        return note

    def toggle_pin(self, note_id: int, user_id: int) -> bool:
        note = self.get_owned(note_id, user_id)
        note.is_pinned = not note.is_pinned
        record_audit(self.db, user_id, "PIN_NOTE" if note.is_pinned else "UNPIN_NOTE", "Note", note.id)
        self.db.commit()
        return True

    def delete(self, note_id: int, user_id: int) -> bool:
        note = self.get_owned(note_id, user_id)
        self.db.delete(note)
        record_audit(self.db, user_id, "DELETE_NOTE", "Note", note_id)
        self.db.commit()
        return True
