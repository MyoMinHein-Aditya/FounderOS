import pytest
from fastapi import HTTPException

from repositories.goal import GoalRepository
from schemas.goal import GoalCreate, GoalUpdate
from services.goal_service import GoalService


@pytest.fixture
def service(db_session):
    return GoalService(GoalRepository(db_session), db_session)


def test_goal_lifecycle_and_isolation(service, owners):
    alice, bob, alpha = owners["alice"], owners["bob"], owners["alpha"]
    goal = service.create(GoalCreate(title="Ship", description="v1", startup_id=alpha.id), alice.id)
    assert goal.startup_id == alpha.id
    assert service.get_all_by_owner(bob.id) == []
    assert service.get_all_by_owner(alice.id, startup_id=alpha.id)[0].id == goal.id
    assert service.get_all_by_owner(alice.id, startup_id=owners["beta"].id) == []

    with pytest.raises(HTTPException) as error:
        service.create(GoalCreate(title="x", description="", startup_id=alpha.id), bob.id)
    assert error.value.status_code == 403
    for call in (lambda: service.complete(goal.id, bob.id),
                 lambda: service.update(goal.id, bob.id, GoalUpdate(title="stolen"))):
        with pytest.raises(HTTPException) as error:
            call()
        assert error.value.status_code == 404

    assert service.update(goal.id, alice.id, GoalUpdate(title="Launch")).title == "Launch"
    assert service.complete(goal.id, alice.id)
    assert service.get_all_by_owner(alice.id, status="Completed")[0].title == "Launch"
