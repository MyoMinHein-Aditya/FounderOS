import pytest
from fastapi import HTTPException

from repositories.note import NoteRepository
from services.note_service import NoteService


@pytest.fixture
def service(db_session):
    return NoteService(NoteRepository(db_session), db_session)


def test_list_search_tag_and_pin(service, owners):
    alice, alpha = owners["alice"], owners["alpha"]
    first = service.create(alice.id, alpha.id, "First", "roadmap", "ops, hiring")
    service.create(alice.id, alpha.id, "Second", "100% done", "hiring-plan")
    assert [n.title for n in service.get_by_startup(alice.id, alpha.id)] == ["Second", "First"]
    service.toggle_pin(first.id, alice.id)
    assert [n.title for n in service.get_by_startup(alice.id, alpha.id)] == ["First", "Second"]
    assert [n.title for n in service.get_by_startup(alice.id, alpha.id, tag="hiring")] == ["First"]
    assert [n.title for n in service.get_by_startup(alice.id, alpha.id, search="100%")] == ["Second"]
    assert service.get_by_startup(alice.id, alpha.id, search="%nothing") == []


def test_other_users_cannot_touch_notes(service, owners):
    alice, bob, alpha = owners["alice"], owners["bob"], owners["alpha"]
    note = service.create(alice.id, alpha.id, "Private", "secret")
    for call in (lambda: service.get_by_startup(bob.id, alpha.id),
                 lambda: service.create(bob.id, alpha.id, "x", "y"),
                 lambda: service.update(note.id, bob.id, "x"),
                 lambda: service.toggle_pin(note.id, bob.id),
                 lambda: service.delete(note.id, bob.id)):
        with pytest.raises(HTTPException) as error:
            call()
        assert error.value.status_code == 404
    assert service.delete(note.id, alice.id)
