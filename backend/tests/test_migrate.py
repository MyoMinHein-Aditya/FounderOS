from sqlalchemy import create_engine, inspect, text

from scripts.migrate import migrate


def test_migrates_old_schema_without_losing_data(tmp_path):
    engine = create_engine(f"sqlite:///{(tmp_path / 'old.db').as_posix()}")
    with engine.begin() as conn:
        conn.execute(text("CREATE TABLE users (id INTEGER PRIMARY KEY, name VARCHAR NOT NULL, "
                          "email VARCHAR NOT NULL UNIQUE, password VARCHAR NOT NULL)"))
        conn.execute(text("CREATE TABLE startups (id INTEGER PRIMARY KEY, name VARCHAR NOT NULL, "
                          "description VARCHAR, stage VARCHAR, industry VARCHAR, owner_id INTEGER)"))
        conn.execute(text("INSERT INTO users VALUES (1, 'A', 'a@example.com', 'hash')"))
        conn.execute(text("INSERT INTO startups (id, name, owner_id) VALUES (1, 'Old', 1)"))

    assert "added column startups.is_published" in migrate(engine)
    assert migrate(engine) == []

    with engine.begin() as conn:
        conn.execute(text("INSERT INTO startups (id, name, owner_id) VALUES (2, 'New', 1)"))
        assert conn.execute(text("SELECT is_published FROM startups ORDER BY id")).scalars().all() == [0, 0]  # opt in only
        assert conn.execute(text("SELECT role FROM users")).scalar() == "founder"
        assert {"audit_logs", "watchlists", "investment_requests"} <= set(inspect(conn).get_table_names())
    engine.dispose()
