from sqlalchemy.orm import Session

from models.document import Document
from repositories.document import DocumentRepository
from services.audit_log_service import record_audit
from utils.ownership import get_owned_startup


class DocumentService:
    def __init__(self, repo: DocumentRepository, db: Session):
        self.repo = repo
        self.db = db

    def _find(self, user_id: int, startup_id: int, type: str):
        return self.db.query(Document).filter(
            Document.user_id == user_id, Document.startup_id == startup_id, Document.type == type
        ).first()

    def save(self, user_id: int, startup_id: int, type: str, content: str) -> Document:
        get_owned_startup(self.db, startup_id, user_id)
        doc = self._find(user_id, startup_id, type)
        if not doc:
            doc = Document(user_id=user_id, startup_id=startup_id, type=type)
            self.db.add(doc)
        doc.content = content
        self.db.flush()
        record_audit(self.db, user_id, "SAVE_DOCUMENT", "Document", doc.id, startup_id=startup_id, type=type)
        self.db.commit()
        self.db.refresh(doc)
        return doc

    def get_by_startup(self, user_id: int, startup_id: int, type: str) -> Document:
        get_owned_startup(self.db, startup_id, user_id)
        doc = self._find(user_id, startup_id, type)
        return doc or Document(user_id=user_id, startup_id=startup_id, type=type, content="")
