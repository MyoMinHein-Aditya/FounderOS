import pytest
from fastapi import HTTPException

from models.document import Document
from repositories.document import DocumentRepository
from services.document_service import DocumentService


@pytest.fixture
def service(db_session):
    return DocumentService(DocumentRepository(db_session), db_session)


def test_save_updates_in_place_and_is_isolated(service, db_session, owners):
    alice, bob, alpha = owners["alice"], owners["bob"], owners["alpha"]
    assert service.get_by_startup(alice.id, alpha.id, "PRD").content == ""
    service.save(alice.id, alpha.id, "PRD", "v1")
    service.save(alice.id, alpha.id, "PRD", "v2")
    assert db_session.query(Document).count() == 1
    assert service.get_by_startup(alice.id, alpha.id, "PRD").content == "v2"

    with pytest.raises(HTTPException):
        service.get_by_startup(bob.id, alpha.id, "PRD")
    with pytest.raises(HTTPException):
        service.save(bob.id, alpha.id, "PRD", "intruder")
