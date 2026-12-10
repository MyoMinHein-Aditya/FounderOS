-- FounderOS schema (PostgreSQL / Supabase) for a NEW database.
-- Existing databases: run `python scripts/migrate.py` instead.

CREATE TABLE IF NOT EXISTS calendar_events (
    id SERIAL NOT NULL,
    user_id INTEGER,
    startup_id INTEGER,
    title VARCHAR,
    description VARCHAR,
    date VARCHAR,
    created_at TIMESTAMP WITHOUT TIME ZONE,
    PRIMARY KEY (id)
);
CREATE INDEX IF NOT EXISTS ix_calendar_events_startup_id ON calendar_events (startup_id);
CREATE INDEX IF NOT EXISTS ix_calendar_events_user_id ON calendar_events (user_id);

CREATE TABLE IF NOT EXISTS comments (
    id SERIAL NOT NULL,
    task_id INTEGER,
    user_id INTEGER,
    username VARCHAR,
    content VARCHAR,
    created_at TIMESTAMP WITHOUT TIME ZONE,
    PRIMARY KEY (id)
);
CREATE INDEX IF NOT EXISTS ix_comments_task_id ON comments (task_id);

CREATE TABLE IF NOT EXISTS crm_leads (
    id SERIAL NOT NULL,
    user_id INTEGER,
    startup_id INTEGER,
    name VARCHAR,
    stage VARCHAR,
    amount FLOAT,
    created_at TIMESTAMP WITHOUT TIME ZONE,
    PRIMARY KEY (id)
);
CREATE INDEX IF NOT EXISTS ix_crm_leads_startup_id ON crm_leads (startup_id);
CREATE INDEX IF NOT EXISTS ix_crm_leads_user_id ON crm_leads (user_id);

CREATE TABLE IF NOT EXISTS documents (
    id SERIAL NOT NULL,
    user_id INTEGER,
    startup_id INTEGER,
    type VARCHAR,
    content VARCHAR,
    created_at TIMESTAMP WITHOUT TIME ZONE,
    PRIMARY KEY (id)
);
CREATE INDEX IF NOT EXISTS ix_documents_startup_id ON documents (startup_id);
CREATE INDEX IF NOT EXISTS ix_documents_user_id ON documents (user_id);

CREATE TABLE IF NOT EXISTS notes (
    id SERIAL NOT NULL,
    user_id INTEGER,
    startup_id INTEGER,
    title VARCHAR,
    content VARCHAR,
    tags VARCHAR,
    is_pinned BOOLEAN,
    created_at TIMESTAMP WITHOUT TIME ZONE,
    PRIMARY KEY (id)
);
CREATE INDEX IF NOT EXISTS ix_notes_startup_id ON notes (startup_id);
CREATE INDEX IF NOT EXISTS ix_notes_user_id ON notes (user_id);

CREATE TABLE IF NOT EXISTS notifications (
    id SERIAL NOT NULL,
    user_id INTEGER,
    message VARCHAR,
    link VARCHAR,
    read BOOLEAN,
    created_at TIMESTAMP WITHOUT TIME ZONE,
    PRIMARY KEY (id)
);
CREATE INDEX IF NOT EXISTS ix_notifications_user_id ON notifications (user_id);

CREATE TABLE IF NOT EXISTS team_members (
    id SERIAL NOT NULL,
    team_id INTEGER,
    user_id INTEGER,
    role VARCHAR,
    created_at TIMESTAMP WITHOUT TIME ZONE,
    PRIMARY KEY (id)
);
CREATE INDEX IF NOT EXISTS ix_team_members_team_id ON team_members (team_id);
CREATE INDEX IF NOT EXISTS ix_team_members_user_id ON team_members (user_id);

CREATE TABLE IF NOT EXISTS teams (
    id SERIAL NOT NULL,
    name VARCHAR,
    owner_id INTEGER,
    created_at TIMESTAMP WITHOUT TIME ZONE,
    PRIMARY KEY (id)
);
CREATE INDEX IF NOT EXISTS ix_teams_owner_id ON teams (owner_id);

CREATE TABLE IF NOT EXISTS users (
    id SERIAL NOT NULL,
    name VARCHAR NOT NULL,
    email VARCHAR NOT NULL,
    password VARCHAR NOT NULL,
    role VARCHAR DEFAULT 'founder',
    current_workspace_id INTEGER,
    PRIMARY KEY (id),
    UNIQUE (email)
);
CREATE INDEX IF NOT EXISTS ix_users_id ON users (id);

CREATE TABLE IF NOT EXISTS ai_messages (
    id SERIAL NOT NULL,
    user_id INTEGER,
    role VARCHAR,
    content VARCHAR,
    created_at TIMESTAMP WITHOUT TIME ZONE,
    PRIMARY KEY (id),
    FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS ix_ai_messages_user_id ON ai_messages (user_id);

CREATE TABLE IF NOT EXISTS audit_logs (
    id SERIAL NOT NULL,
    user_id INTEGER,
    action VARCHAR NOT NULL,
    resource_type VARCHAR NOT NULL,
    resource_id INTEGER NOT NULL,
    timestamp TIMESTAMP WITHOUT TIME ZONE,
    details JSON,
    PRIMARY KEY (id),
    FOREIGN KEY(user_id) REFERENCES users (id)
);
CREATE INDEX IF NOT EXISTS ix_audit_logs_id ON audit_logs (id);
CREATE INDEX IF NOT EXISTS ix_audit_logs_user_id ON audit_logs (user_id);

CREATE TABLE IF NOT EXISTS startups (
    id SERIAL NOT NULL,
    name VARCHAR NOT NULL,
    description VARCHAR,
    stage VARCHAR,
    industry VARCHAR,
    owner_id INTEGER,
    revenue FLOAT DEFAULT 0,
    stats JSON,
    is_published BOOLEAN DEFAULT false NOT NULL,
    logo_url VARCHAR,
    website VARCHAR,
    location VARCHAR,
    founding_date VARCHAR,
    business_model VARCHAR,
    team_size INTEGER,
    target_market VARCHAR,
    customers VARCHAR,
    funding_sought FLOAT,
    estimated_valuation FLOAT,
    pitch VARCHAR,
    PRIMARY KEY (id),
    FOREIGN KEY(owner_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS ix_startups_id ON startups (id);
CREATE INDEX IF NOT EXISTS ix_startups_is_published ON startups (is_published);
CREATE INDEX IF NOT EXISTS ix_startups_owner_id ON startups (owner_id);

CREATE TABLE IF NOT EXISTS goals (
    id SERIAL NOT NULL,
    title VARCHAR NOT NULL,
    description VARCHAR,
    status VARCHAR,
    startup_id INTEGER,
    PRIMARY KEY (id),
    FOREIGN KEY(startup_id) REFERENCES startups (id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS ix_goals_id ON goals (id);
CREATE INDEX IF NOT EXISTS ix_goals_startup_id ON goals (startup_id);

CREATE TABLE IF NOT EXISTS investment_requests (
    id SERIAL NOT NULL,
    investor_id INTEGER NOT NULL,
    startup_id INTEGER NOT NULL,
    amount FLOAT NOT NULL,
    message VARCHAR,
    status VARCHAR NOT NULL,
    created_at TIMESTAMP WITHOUT TIME ZONE,
    responded_at TIMESTAMP WITHOUT TIME ZONE,
    PRIMARY KEY (id),
    FOREIGN KEY(investor_id) REFERENCES users (id) ON DELETE CASCADE,
    FOREIGN KEY(startup_id) REFERENCES startups (id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS ix_investment_requests_investor_id ON investment_requests (investor_id);
CREATE INDEX IF NOT EXISTS ix_investment_requests_startup_id ON investment_requests (startup_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_pending_investment_request ON investment_requests (investor_id, startup_id) WHERE status = 'pending';

CREATE TABLE IF NOT EXISTS investments (
    id SERIAL NOT NULL,
    investor_id INTEGER,
    startup_id INTEGER,
    amount FLOAT NOT NULL,
    created_at TIMESTAMP WITHOUT TIME ZONE,
    PRIMARY KEY (id),
    FOREIGN KEY(investor_id) REFERENCES users (id),
    FOREIGN KEY(startup_id) REFERENCES startups (id)
);
CREATE INDEX IF NOT EXISTS ix_investments_id ON investments (id);
CREATE INDEX IF NOT EXISTS ix_investments_investor_id ON investments (investor_id);
CREATE INDEX IF NOT EXISTS ix_investments_startup_id ON investments (startup_id);

CREATE TABLE IF NOT EXISTS watchlists (
    id SERIAL NOT NULL,
    investor_id INTEGER NOT NULL,
    startup_id INTEGER NOT NULL,
    created_at TIMESTAMP WITHOUT TIME ZONE,
    PRIMARY KEY (id),
    CONSTRAINT uq_watchlist_investor_startup UNIQUE (investor_id, startup_id),
    FOREIGN KEY(investor_id) REFERENCES users (id) ON DELETE CASCADE,
    FOREIGN KEY(startup_id) REFERENCES startups (id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS ix_watchlists_investor_id ON watchlists (investor_id);
CREATE INDEX IF NOT EXISTS ix_watchlists_startup_id ON watchlists (startup_id);

CREATE TABLE IF NOT EXISTS tasks (
    id SERIAL NOT NULL,
    title VARCHAR,
    status VARCHAR,
    startup_id INTEGER,
    goal_id INTEGER,
    PRIMARY KEY (id),
    FOREIGN KEY(startup_id) REFERENCES startups (id) ON DELETE CASCADE,
    FOREIGN KEY(goal_id) REFERENCES goals (id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS ix_tasks_goal_id ON tasks (goal_id);
CREATE INDEX IF NOT EXISTS ix_tasks_id ON tasks (id);
CREATE INDEX IF NOT EXISTS ix_tasks_startup_id ON tasks (startup_id);
