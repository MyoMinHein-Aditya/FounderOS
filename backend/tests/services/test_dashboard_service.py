from models.calendar_event import CalendarEvent
from models.goal import Goal
from models.task import Task
from services.dashboard_service import DashboardService


def test_stats_only_include_owned_records(db_session, owners):
    alice, alpha, beta = owners["alice"], owners["alpha"], owners["beta"]
    db_session.add_all([
        Goal(title="Mine", startup_id=alpha.id, status="Pending"),
        Goal(title="Done", startup_id=alpha.id, status="Completed"),
        Goal(title="Theirs", startup_id=beta.id, status="Pending"),
        Task(title="Todo", startup_id=alpha.id, status="Pending"),
        Task(title="Theirs", startup_id=beta.id, status="Pending"),
        CalendarEvent(title="Past", user_id=alice.id, startup_id=alpha.id, date="2000-01-01"),
        CalendarEvent(title="Future", user_id=alice.id, startup_id=alpha.id, date="2999-01-01"),
    ])
    db_session.commit()
    stats = DashboardService(db_session).get_stats(alice.id)
    assert (stats["total_startups"], stats["total_goals"], stats["completed_goals"], stats["total_tasks"]) == (1, 2, 1, 1)
    assert [g["title"] for g in stats["pending_goals_list"]] == ["Mine"]
    assert [e["title"] for e in stats["events_list"]] == ["Future"]
    assert all(item["title"] != "Theirs" for item in stats["recent_stuff"] + stats["todos"])
