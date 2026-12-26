-- ============================================================
-- TaskFlow CRM — SQL-схема для генерации ER-диаграммы
-- Извлечено из SQLAlchemy-моделей app/models/*.py
-- (соответствует sql/schema.sql; внешние ключи заданы явно
--  и именованы для корректного распознавания в ER-редакторах:
--  dbdiagram.io, draw.io, DBeaver, Lucidchart, MySQL Workbench)
-- ============================================================

CREATE TABLE users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name     TEXT    NOT NULL,
    email         TEXT    NOT NULL COLLATE NOCASE,
    password_hash TEXT    NOT NULL,
    role          TEXT    NOT NULL DEFAULT 'employee',
    position      TEXT    NOT NULL DEFAULT '',
    phone         TEXT    NOT NULL DEFAULT '',
    is_active     INTEGER NOT NULL DEFAULT 1,
    created_at    TEXT    NOT NULL DEFAULT (datetime('now')),

    CONSTRAINT uq_users_email      UNIQUE (email),
    CONSTRAINT ck_users_role       CHECK (role IN ('admin', 'manager', 'employee')),
    CONSTRAINT ck_users_is_active  CHECK (is_active IN (0, 1))
);

CREATE INDEX idx_users_role ON users (role);

CREATE TABLE clients (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    name           TEXT    NOT NULL,
    company        TEXT    NOT NULL DEFAULT '',
    contact_person TEXT    NOT NULL DEFAULT '',
    email          TEXT,
    phone          TEXT    NOT NULL DEFAULT '',
    status         TEXT    NOT NULL DEFAULT 'active',
    notes          TEXT    NOT NULL DEFAULT '',
    created_by     INTEGER,
    created_at     TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at     TEXT    NOT NULL DEFAULT (datetime('now')),

    CONSTRAINT fk_clients_created_by FOREIGN KEY (created_by)
        REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT ck_clients_status CHECK (status IN ('active', 'archived'))
);

CREATE INDEX idx_clients_name   ON clients (name);
CREATE INDEX idx_clients_status ON clients (status);

CREATE TABLE projects (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    title       TEXT    NOT NULL,
    description TEXT    NOT NULL DEFAULT '',
    client_id   INTEGER NOT NULL,
    manager_id  INTEGER,
    status      TEXT    NOT NULL DEFAULT 'new',
    priority    TEXT    NOT NULL DEFAULT 'medium',
    budget      REAL    NOT NULL DEFAULT 0,
    start_date  TEXT,
    deadline    TEXT,
    created_by  INTEGER,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at  TEXT    NOT NULL DEFAULT (datetime('now')),

    CONSTRAINT fk_projects_client  FOREIGN KEY (client_id)
        REFERENCES clients (id) ON DELETE RESTRICT,
    CONSTRAINT fk_projects_manager FOREIGN KEY (manager_id)
        REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_projects_created_by FOREIGN KEY (created_by)
        REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT ck_projects_status   CHECK (status IN ('new', 'in_progress', 'on_hold', 'done', 'cancelled')),
    CONSTRAINT ck_projects_priority CHECK (priority IN ('low', 'medium', 'high')),
    CONSTRAINT ck_projects_budget   CHECK (budget >= 0)
);

CREATE INDEX idx_projects_client   ON projects (client_id);
CREATE INDEX idx_projects_manager  ON projects (manager_id);
CREATE INDEX idx_projects_status   ON projects (status);
CREATE INDEX idx_projects_deadline ON projects (deadline);

CREATE TABLE tasks (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    title       TEXT    NOT NULL,
    description TEXT    NOT NULL DEFAULT '',
    project_id  INTEGER NOT NULL,
    assignee_id INTEGER,
    status      TEXT    NOT NULL DEFAULT 'todo',
    priority    TEXT    NOT NULL DEFAULT 'medium',
    due_date    TEXT,
    created_by  INTEGER,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at  TEXT    NOT NULL DEFAULT (datetime('now')),

    CONSTRAINT fk_tasks_project    FOREIGN KEY (project_id)
        REFERENCES projects (id) ON DELETE CASCADE,
    CONSTRAINT fk_tasks_assignee   FOREIGN KEY (assignee_id)
        REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_tasks_created_by FOREIGN KEY (created_by)
        REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT ck_tasks_status   CHECK (status IN ('todo', 'in_progress', 'review', 'done')),
    CONSTRAINT ck_tasks_priority CHECK (priority IN ('low', 'medium', 'high'))
);

CREATE INDEX idx_tasks_project  ON tasks (project_id);
CREATE INDEX idx_tasks_assignee ON tasks (assignee_id);
CREATE INDEX idx_tasks_status   ON tasks (status);
CREATE INDEX idx_tasks_due_date ON tasks (due_date);

CREATE TABLE sessions (
    token      TEXT    PRIMARY KEY,
    user_id    INTEGER NOT NULL,
    created_at TEXT    NOT NULL DEFAULT (datetime('now')),
    expires_at TEXT    NOT NULL,

    CONSTRAINT fk_sessions_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX idx_sessions_user    ON sessions (user_id);
CREATE INDEX idx_sessions_expires ON sessions (expires_at);

CREATE TABLE activity_log (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER,
    action      TEXT    NOT NULL,
    entity_type TEXT    NOT NULL,
    entity_id   INTEGER,
    message     TEXT    NOT NULL,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now')),

    CONSTRAINT fk_activity_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT ck_activity_action CHECK (action IN ('create', 'update', 'delete', 'login'))
);

CREATE INDEX idx_activity_created ON activity_log (created_at);

-- ============================================================
-- Связи (все 1:N):
--   users     ──< clients       (clients.created_by)
--   users     ──< projects      (projects.manager_id, projects.created_by)
--   users     ──< tasks         (tasks.assignee_id, tasks.created_by)
--   users     ──< sessions      (sessions.user_id, CASCADE)
--   users     ──< activity_log  (activity_log.user_id)
--   clients   ──< projects      (projects.client_id, RESTRICT)
--   projects  ──< tasks         (tasks.project_id, CASCADE)
-- ============================================================
