import pytest
from fastapi import HTTPException

from models.task import Task
from services.collaboration_service import CollaborationService


@pytest.fixture
def service(db_session):
    return CollaborationService(db_session)


def status_of(call):
    with pytest.raises(HTTPException) as error:
        call()
    return error.value.status_code


def test_membership_rules_and_comment_access(service, db_session, owners):
    alice, bob = owners["alice"], owners["bob"]
    task = Task(title="T", startup_id=owners["alpha"].id)
    db_session.add(task)
    db_session.commit()
    team = service.create_team(alice.id, "Core")

    assert status_of(lambda: service.get_members(team.id, bob.id)) == 404
    assert status_of(lambda: service.add_member(team.id, bob.id, bob.email, "Admin")) == 404
    assert status_of(lambda: service.add_comment(task.id, bob.id, "hi")) == 404
    assert status_of(lambda: service.get_comments(task.id, bob.id)) == 404

    service.add_member(team.id, alice.id, "BOB@example.com", "Member")
    assert {m["name"] for m in service.get_members(team.id, bob.id)} == {"Alice", "Bob"}
    assert status_of(lambda: service.add_member(team.id, bob.id, alice.email, "Member")) == 403
    assert service.add_comment(task.id, bob.id, "hi").username == "Bob"
    assert [c.content for c in service.get_comments(task.id, alice.id)] == ["hi"]
    assert service.task_audience(task.id) == {alice.id, bob.id}
