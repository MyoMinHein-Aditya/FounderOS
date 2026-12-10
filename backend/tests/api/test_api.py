"""End to end tests through the HTTP API."""
from datetime import datetime
from unittest.mock import patch

import pytest
from starlette.websockets import WebSocketDisconnect

from middleware.rate_limit import auth_limiter
from models.investment import Investment
from models.users import User

PASSWORD = "password1"


def sign_up(client, email, role="founder", name=None):
    auth_limiter.reset()
    body = {"name": name or email.split("@")[0], "email": email, "password": PASSWORD, "role": role}
    assert client.post("/auth/register", json=body).status_code == 200
    token = client.post("/auth/login", json={"email": email, "password": PASSWORD}).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def new_startup(client, headers, name="Alpha", industry="Fintech", stage="Seed", **profile):
    response = client.post("/startup/create", headers=headers,
                           json={"name": name, "description": "d", "stage": stage, "industry": industry})
    assert response.status_code == 200, response.text
    startup_id = response.json()["startup_id"]
    if profile:
        response = client.patch(f"/startup/{startup_id}", headers=headers, json=profile)
        assert response.status_code == 200, response.text
    return startup_id


def new_goal(client, headers, startup_id, title="g"):
    response = client.post("/goal/create", headers=headers,
                           json={"title": title, "description": "", "startup_id": startup_id})
    assert response.status_code == 200, response.text
    return {"id": response.json()["goal_id"]}


def new_task(client, headers, startup_id, goal_id):
    response = client.post("/task/create", headers=headers,
                           json={"title": "t", "startup_id": startup_id, "goal_id": goal_id})
    assert response.status_code == 200, response.text
    return {"id": response.json()["task_id"]}


@pytest.fixture
def founder(client):
    return sign_up(client, "founder@example.com")


@pytest.fixture
def investor(client):
    return sign_up(client, "investor@example.com", "investor")


def test_auth_and_registration_rules(client):
    headers = sign_up(client, "Mixed@Example.com")
    me = client.get("/auth/me", headers=headers).json()
    assert (me["email"], me["role"]) == ("mixed@example.com", "founder")
    assert "password" not in me
    assert client.post("/auth/login", json={"email": "MIXED@example.com", "password": PASSWORD}).status_code == 200
    assert client.get("/auth/me").status_code == 401
    assert client.get("/auth/me", headers={"Authorization": "Bearer nope"}).status_code == 401

    auth_limiter.reset()
    base = {"name": "x", "email": "x@example.com", "password": PASSWORD}
    for bad in ({"role": "admin"}, {"email": "not-an-email"}, {"password": "123"}, {"password": "p" * 73}):
        response = client.post("/auth/register", json={**base, **bad})
        assert response.status_code == 422, bad
        assert '"input"' not in response.text
    assert client.post("/auth/register", json={**base, "email": "mixed@EXAMPLE.com"}).status_code == 400


def test_legacy_mixed_case_account_can_log_in(client, db_session):
    from utils.security import hash_password
    db_session.add(User(name="Old", email="Old.User@Example.com", password=hash_password("abc"), role="founder"))
    db_session.commit()
    response = client.post("/auth/login", json={"email": "old.user@example.com", "password": "abc"})
    assert response.status_code == 200


def test_role_comes_from_the_database(client, db_session, founder):
    db_session.query(User).filter(User.email == "founder@example.com").update({"role": "investor"})
    db_session.commit()
    assert client.get("/startup/get_startups", headers=founder).status_code == 403
    assert client.get("/investor/discover", headers=founder).status_code == 200


def test_roles_are_enforced(client, founder, investor):
    for url in ("/startup/get_startups", "/goal/get_my_goals", "/dashboard/get_stats", "/export/goals/csv",
                "/startup/investment-requests"):
        assert client.get(url, headers=investor).status_code == 403, url
    for url in ("/investor/discover", "/investor/watchlist", "/investor/requests", "/investor/market"):
        assert client.get(url, headers=founder).status_code == 403, url
        assert client.get(url).status_code == 401, url


def test_startup_list_with_progress_and_goal_association(client, founder):
    assert client.get("/startup/get_startups", headers=founder).json() == []
    startup_id = new_startup(client, founder)
    me = client.get("/auth/me", headers=founder).json()

    goal = new_goal(client, founder, startup_id, "Ship")
    assert client.patch(f"/goal/{goal['id']}/finish_goal", headers=founder).status_code == 200

    response = client.get("/startup/get_startups?page=1&limit=100", headers=founder)
    assert response.status_code == 200
    item = response.json()[0]
    assert item["owner_id"] == me["id"]
    assert (item["total_goals"], item["completed_goals"], item["goal_pct"], item["task_pct"]) == (1, 1, 100, 0)
    assert item["is_published"] is False

    goals = client.get(f"/goal/get_my_goals?startup_id={startup_id}", headers=founder).json()
    assert [(g["title"], g["startup_id"]) for g in goals] == [("Ship", startup_id)]
    updated = client.patch(f"/goal/{goal['id']}", headers=founder, json={"title": "Launch"})
    assert updated.json()["title"] == "Launch"


def test_startup_with_null_columns_is_listed(client, db_session, founder):
    from models.startup import Startup
    me = client.get("/auth/me", headers=founder).json()
    db_session.add(Startup(name="Bare", owner_id=me["id"]))
    db_session.commit()
    item = client.get("/startup/get_startups", headers=founder).json()[0]
    assert (item["description"], item["stage"], item["industry"], item["revenue"]) == ("", "", "", 0)


def test_data_isolation_between_founders(client, founder):
    other = sign_up(client, "other@example.com")
    startup_id = new_startup(client, founder)
    goal = new_goal(client, founder, startup_id)
    task = new_task(client, founder, startup_id, goal["id"])

    assert client.get("/startup/get_startups", headers=other).json() == []
    assert client.get("/goal/get_my_goals", headers=other).json() == []
    attempts = [
        ("patch", f"/startup/{startup_id}", {"name": "stolen"}),
        ("post", "/goal/create", {"title": "x", "description": "", "startup_id": startup_id}),
        ("patch", f"/goal/{goal['id']}", {"title": "x"}),
        ("patch", f"/goal/{goal['id']}/finish_goal", None),
        ("get", f"/task/get_tasks/{startup_id}", None),
        ("patch", f"/task/{task['id']}/finish_task", None),
        ("post", "/calendar/create", {"startup_id": startup_id, "title": "x", "date": "2030-01-01"}),
        ("get", f"/calendar/get_events/{startup_id}", None),
        ("post", "/crm/create", {"startup_id": startup_id, "name": "x"}),
        ("get", f"/crm/get_leads/{startup_id}", None),
        ("post", "/notes/create", {"startup_id": startup_id, "title": "x", "content": "y"}),
        ("get", f"/notes/get_notes/{startup_id}", None),
        ("post", "/documents/save", {"startup_id": startup_id, "type": "PRD", "content": "x"}),
        ("get", f"/documents/get_document/{startup_id}/PRD", None),
        ("get", f"/collaboration/tasks/{task['id']}/comments", None),
        ("post", f"/collaboration/tasks/{task['id']}/comments", {"content": "x"}),
        ("post", f"/ai-features/strategy/{startup_id}", None),
    ]
    for method, url, body in attempts:
        kwargs = {"headers": other}
        if body is not None:
            kwargs["json"] = body
        response = getattr(client, method)(url, **kwargs)
        assert response.status_code in (403, 404), (url, response.status_code, response.text)


def test_input_validation(client, founder, investor):
    startup_id = new_startup(client, founder)
    cases = [
        (client.post, "/startup/create", founder, {"name": "  "}),
        (client.patch, f"/startup/{startup_id}", founder, {"revenue": -1}),
        (client.patch, f"/startup/{startup_id}", founder, {"website": "javascript:alert(1)"}),
        (client.post, "/crm/create", founder, {"startup_id": startup_id, "name": "x", "stage": "Won"}),
        (client.post, "/calendar/create", founder, {"startup_id": startup_id, "title": "x", "date": "soon"}),
        (client.post, "/investor/request", investor, {"startup_id": startup_id, "amount": 0}),
        (client.post, "/investor/request", investor, {"startup_id": startup_id, "amount": "inf"}),
    ]
    for method, url, headers, body in cases:
        assert method(url, headers=headers, json=body).status_code == 422, (url, body)
    for url in ("/investor/discover?page=0", "/investor/discover?limit=101", "/investor/discover?sort_by=owner"):
        assert client.get(url, headers=investor).status_code == 422, url


def test_publish_discover_search_filter_and_watchlist(client, founder, investor):
    alpha = new_startup(client, founder, "Alpha Pay", is_published=True, revenue=10, funding_sought=1000,
                        website="alpha.example.com", location="Pune")
    beta = new_startup(client, founder, "Beta Health", industry="Health", stage="Series A",
                       is_published=True, revenue=50, funding_sought=500)
    hidden = new_startup(client, founder, "Hidden")

    page = client.get("/investor/discover", headers=investor).json()
    assert (page["total"], page["page"], page["total_pages"]) == (2, 1, 1)
    assert [i["id"] for i in page["items"]] == [beta, alpha]
    assert page["items"][1]["website"] == "https://alpha.example.com"
    assert page["items"][1]["founder_name"] == "founder"

    def ids(query):
        return [i["id"] for i in client.get(f"/investor/discover?{query}", headers=investor).json()["items"]]

    assert ids("search=alpha") == [alpha]
    assert ids("industry=health") == [beta]
    assert ids("stage=Seed") == [alpha]
    assert ids("sort_by=name") == [alpha, beta]
    assert ids("sort_by=revenue") == [beta, alpha]
    assert ids("limit=1&page=2") == [alpha]
    assert ids("search=hidden") == []

    assert client.get("/investor/filters", headers=investor).json() == {
        "industries": ["Fintech", "Health"], "stages": ["Seed", "Series A"]}
    market = client.get("/investor/market", headers=investor).json()
    assert (market["total_startups"], market["total_funding_sought"]) == (2, 1500)
    assert {"name": "Health", "count": 1} in market["by_industry"]

    detail = client.get(f"/investor/startup/{alpha}", headers=investor).json()
    assert detail["location"] == "Pune" and "pitch" in detail
    assert client.get(f"/investor/startup/{hidden}", headers=investor).status_code == 404

    assert client.post("/investor/watchlist", headers=investor, json={"startup_id": hidden}).status_code == 404
    for _ in range(2):
        assert client.post("/investor/watchlist", headers=investor, json={"startup_id": alpha}).status_code == 200
    saved = client.get("/investor/watchlist", headers=investor).json()
    assert [i["id"] for i in saved] == [alpha] and saved[0]["is_watchlisted"]

    # Unpublishing removes it from every investor view.
    client.patch(f"/startup/{alpha}", headers=founder, json={"is_published": False})
    assert ids("") == [beta]
    assert client.get("/investor/watchlist", headers=investor).json() == []
    client.patch(f"/startup/{alpha}", headers=founder, json={"is_published": True})
    assert client.delete(f"/investor/watchlist/{alpha}", headers=investor).status_code == 200
    assert client.delete(f"/investor/watchlist/{alpha}", headers=investor).status_code == 404

    assert client.post("/investor/invest", headers=investor, json={}).status_code in (404, 405)
    assert client.get("/investor/founders", headers=investor).status_code == 404


def test_investment_request_accept_and_decline(client, db_session, founder, investor):
    other = sign_up(client, "other@example.com")
    startup_id = new_startup(client, founder, is_published=True)
    body = {"startup_id": startup_id, "amount": 2500, "message": "hello"}

    created = client.post("/investor/request", headers=investor, json=body).json()
    assert created["status"] == "pending"
    assert client.post("/investor/request", headers=investor, json=body).status_code == 409

    incoming = client.get("/startup/investment-requests", headers=founder).json()
    assert incoming[0]["investor_email"] == "investor@example.com"
    assert incoming[0]["startup_name"] == "Alpha" and incoming[0]["amount"] == 2500
    assert client.get("/startup/investment-requests", headers=other).json() == []

    url = f"/startup/investment-requests/{created['id']}"
    assert client.patch(url, headers=other, json={"status": "accepted"}).status_code == 404
    assert client.patch(url, headers=investor, json={"status": "accepted"}).status_code == 403
    assert db_session.query(Investment).count() == 0
    assert client.patch(url, headers=founder, json={"status": "accepted"}).json()["status"] == "accepted"
    assert client.patch(url, headers=founder, json={"status": "declined"}).status_code == 409
    assert db_session.query(Investment).one().amount == 2500
    assert client.get("/investor/requests", headers=investor).json()[0]["status"] == "accepted"

    second = client.post("/investor/request", headers=investor, json=body).json()
    client.patch(f"/startup/investment-requests/{second['id']}", headers=founder, json={"status": "declined"})
    assert db_session.query(Investment).count() == 1


def test_audit_log_content_and_permissions(client, founder, investor):
    auth_limiter.reset()
    client.post("/auth/login", json={"email": "founder@example.com", "password": "wrong-password"})
    startup_id = new_startup(client, founder, is_published=True)
    client.post("/documents/save", headers=founder,
                json={"startup_id": startup_id, "type": "PRD", "content": "TOP-SECRET-BODY"})
    client.post("/investor/watchlist", headers=investor, json={"startup_id": startup_id})

    response = client.get("/audit/my_logs?limit=100", headers=founder)
    logs = response.json()
    actions = [log["action"] for log in logs]
    assert {"REGISTER", "LOGIN", "LOGIN_FAILED", "CREATE_STARTUP", "PUBLISH_STARTUP", "SAVE_DOCUMENT"} <= set(actions)
    assert actions[0] == "SAVE_DOCUMENT"
    assert set(logs[0]) == {"id", "user_id", "action", "resource_type", "resource_id", "timestamp", "metadata"}
    assert logs[0]["metadata"] == {"startup_id": startup_id, "type": "PRD"}
    timestamp = datetime.fromisoformat(logs[0]["timestamp"].replace("Z", "+00:00"))
    assert timestamp.utcoffset().total_seconds() == 0
    assert "TOP-SECRET-BODY" not in response.text and PASSWORD not in response.text
    assert "ADD_WATCHLIST" not in actions

    investor_actions = {log["action"] for log in client.get("/audit/my_logs", headers=investor).json()}
    assert "ADD_WATCHLIST" in investor_actions and "CREATE_STARTUP" not in investor_actions
    only = client.get("/audit/my_logs?action=LOGIN_FAILED", headers=founder).json()
    assert [log["action"] for log in only] == ["LOGIN_FAILED"]
    assert client.get("/audit/my_logs").status_code == 401


def test_notes_export_and_dashboard(client, founder):
    startup_id = new_startup(client, founder)
    note = client.post("/notes/create", headers=founder,
                       json={"startup_id": startup_id, "title": "n", "content": "c", "tags": "a,b"}).json()
    response = client.get(f"/notes/get_notes/{startup_id}?tag=b", headers=founder)
    assert [n["id"] for n in response.json()] == [note["id"]]
    new_goal(client, founder, startup_id, "=HYPERLINK(1)")
    assert "'=HYPERLINK(1)" in client.get("/export/goals/csv", headers=founder).text
    assert client.get("/dashboard/get_stats", headers=founder).json()["total_goals"] == 1


def test_ai_features_take_json_bodies(client, founder):
    startup_id = new_startup(client, founder)
    with patch("services.ai_service.founder_agent.chat", return_value="ok"):
        assert client.post(f"/ai-features/analyst/{startup_id}", headers=founder,
                           json={"metrics_data": "mrr 1"}).json() == {"analysis": "ok"}
        assert client.post("/ai-features/meetings/extract", headers=founder,
                           json={"notes_text": "n"}).json() == {"analysis": "ok"}
        assert client.post("/ai-features/writer/generate", headers=founder,
                           json={"doc_type": "PRD", "startup_id": startup_id}).json() == {"content": "ok"}
        assert client.post(f"/ai-features/strategy/{startup_id}", headers=founder).json() == {"analysis": "ok"}


def test_ai_without_key_and_bad_task_output(client, founder):
    from ai.llm import get_client
    from config import get_settings

    startup_id = new_startup(client, founder)
    goal = new_goal(client, founder, startup_id)
    with patch("agents.task_agent.ask_ai", return_value="not json"):
        assert client.post(f"/task/generate_from_goal/{goal['id']}", headers=founder).status_code == 502
    assert client.get(f"/task/get_tasks/{startup_id}", headers=founder).json() == []
    with patch("agents.task_agent.ask_ai", return_value='```json\n{"tasks": ["a", "b"]}\n```'):
        generated = client.post(f"/task/generate_from_goal/{goal['id']}", headers=founder).json()
        assert len(generated["tasks"]) == 2

    get_client.cache_clear()
    with patch.object(get_settings(), "GROQ_API_KEY", ""):
        assert client.post("/chat/chat", headers=founder, json={"message": "hi"}).status_code == 503


def test_websocket_requires_token_and_only_reaches_authorized_users(client, founder):
    other = sign_up(client, "other@example.com")
    startup_id = new_startup(client, founder)
    goal = new_goal(client, founder, startup_id)
    task = new_task(client, founder, startup_id, goal["id"])

    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect("/ws") as socket:
            socket.send_text("bad")
            socket.receive_text()

    from routes.ws import manager
    owner_token = founder["Authorization"].split()[1]
    other_token = other["Authorization"].split()[1]
    with client.websocket_connect("/ws") as owner_socket:
        owner_socket.send_text(owner_token)
        assert owner_socket.receive_json() == {"type": "ready"}
        with client.websocket_connect("/ws") as other_socket:
            other_socket.send_text(other_token)
            assert other_socket.receive_json() == {"type": "ready"}
            sent = []
            for connection, user_id in list(manager.active_connections.items()):
                original = connection.send_json

                async def spy(message, original=original, user_id=user_id):
                    sent.append(user_id)
                    await original(message)

                connection.send_json = spy
            client.post(f"/collaboration/tasks/{task['id']}/comments", headers=founder, json={"content": "hi"})
            message = owner_socket.receive_json()
            assert message["type"] == "new_comment" and message["comment"]["username"] == "founder"
            assert sent == [client.get("/auth/me", headers=founder).json()["id"]]


def test_forced_team_membership_grants_no_access_and_can_be_left(client, founder):
    attacker = sign_up(client, "attacker@example.com")
    startup_id = new_startup(client, founder)
    task = new_task(client, founder, startup_id, new_goal(client, founder, startup_id)["id"])
    comments = f"/collaboration/tasks/{task['id']}/comments"

    team = client.post("/collaboration/teams/create", headers=attacker, json={"name": "x"}).json()["id"]
    added = client.post(f"/collaboration/teams/{team}/add_member", headers=attacker,
                        json={"email": "founder@example.com", "role": "Member"})
    assert added.status_code == 200
    assert client.get(comments, headers=attacker).status_code == 404
    assert client.post(comments, headers=attacker, json={"content": "x"}).status_code == 404

    assert client.post(f"/collaboration/teams/{team}/leave", headers=attacker).status_code == 400
    assert client.post(f"/collaboration/teams/{team}/leave", headers=founder).status_code == 200
    assert client.get("/collaboration/teams/my_team", headers=founder).json() is None


def test_cors_rate_limit_and_health(client):
    allowed = client.get("/", headers={"Origin": "http://localhost:5173"})
    assert allowed.headers["access-control-allow-origin"] == "http://localhost:5173"
    denied = client.get("/", headers={"Origin": "https://evil.example.com"})
    assert "access-control-allow-origin" not in denied.headers
    assert "dialect" not in client.get("/db-test").json()

    auth_limiter.reset()
    body = {"email": "nobody@example.com", "password": PASSWORD}
    codes = [client.post("/auth/login", json=body).status_code for _ in range(11)]
    assert codes == [401] * 10 + [429]
    limited = client.post("/auth/login", json=body, headers={"Origin": "http://localhost:5173"})
    assert limited.headers["access-control-allow-origin"] == "http://localhost:5173"
