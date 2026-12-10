import pytest
from fastapi import HTTPException

from models.audit_log import AuditLog
from repositories.calendar import CalendarRepository
from services.calendar_service import CalendarService


@pytest.fixture
def service(db_session):
    return CalendarService(CalendarRepository(db_session), db_session)


def test_events_are_isolated_and_audited(service, db_session, owners):
    alice, bob, alpha = owners["alice"], owners["bob"], owners["alpha"]
    later = service.create(alice.id, alpha.id, "Later", "", "2030-02-01")
    service.create(alice.id, alpha.id, "Sooner", "", "2030-01-01")
    assert [e.title for e in service.get_by_startup(alice.id, alpha.id)] == ["Sooner", "Later"]

    for call in (lambda: service.get_by_startup(bob.id, alpha.id),
                 lambda: service.create(bob.id, alpha.id, "x", "", "2030-01-01"),
                 lambda: service.delete(later.id, bob.id)):
        with pytest.raises(HTTPException) as error:
            call()
        assert error.value.status_code == 404

    service.delete(later.id, alice.id)
    assert [e.title for e in service.get_by_startup(alice.id, alpha.id)] == ["Sooner"]
    actions = [a.action for a in db_session.query(AuditLog).order_by(AuditLog.id)]
    assert actions == ["CREATE_EVENT", "CREATE_EVENT", "DELETE_EVENT"]
