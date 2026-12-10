import pytest
from fastapi import HTTPException

from models.audit_log import AuditLog
from repositories.crm import CRMRepository
from services.crm_service import CRMService


@pytest.fixture
def service(db_session):
    return CRMService(CRMRepository(db_session), db_session)


def test_leads_are_isolated_and_audited(service, db_session, owners):
    alice, bob, alpha = owners["alice"], owners["bob"], owners["alpha"]
    lead = service.create(alice.id, alpha.id, "Acme", "Lead", 500)
    assert service.update_stage(lead.id, alice.id, "Closed").stage == "Closed"

    for call in (lambda: service.get_by_startup(bob.id, alpha.id),
                 lambda: service.create(bob.id, alpha.id, "x", "Lead", 1),
                 lambda: service.update_stage(lead.id, bob.id, "Lead"),
                 lambda: service.delete(lead.id, bob.id)):
        with pytest.raises(HTTPException) as error:
            call()
        assert error.value.status_code == 404

    stage_log = db_session.query(AuditLog).filter(AuditLog.action == "UPDATE_LEAD_STAGE").one()
    assert stage_log.details == {"previous": "Lead", "stage": "Closed"}
    service.delete(lead.id, alice.id)
    assert service.get_by_startup(alice.id, alpha.id) == []
