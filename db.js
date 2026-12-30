// ============================================================
// Student Task Manager - Database connection and tables
// ============================================================

const path = require("path");
const Database = require("better-sqlite3");

// Open (or create) the SQLite database file in the project folder
const db = new Database(path.join(__dirname, "database.db"));

// SQLite does not enforce foreign keys unless we turn this on
db.pragma("foreign_keys = ON");

// Users table: one row per student
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT NOT NULL,
    email         TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL
  )
`);

// The columns and rules of the tasks table. It is written once here because
// it is used both for a brand new database and for upgrading an old one.
const TASK_COLUMNS = `
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL,
  title       TEXT NOT NULL,
  description TEXT,
  status      TEXT NOT NULL DEFAULT 'pending'
              CHECK (status IN ('pending', 'in_progress', 'completed')),
  priority    TEXT NOT NULL DEFAULT 'Medium'
              CHECK (priority IN ('Low', 'Medium', 'High')),
  due_date    TEXT, -- "YYYY-MM-DD", or empty (NULL) if there is no due date
  created_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
`;

// Tasks table: each task belongs to one user
db.exec(`CREATE TABLE IF NOT EXISTS tasks (${TASK_COLUMNS})`);

// ------------------------------------------------------------
// Upgrade an older tasks table (made before priority and due dates)
// ------------------------------------------------------------
// SQLite cannot change the rule on the status column, so we build a new
// table, copy every task into it, and then swap the two.
// Existing tasks get priority "Medium" and no due date.
const hasPriority = db
  .prepare("SELECT 1 FROM pragma_table_info('tasks') WHERE name = 'priority'")
  .get();

if (!hasPriority) {
  // A transaction means: either every step happens, or none of them do
  const upgradeTasksTable = db.transaction(() => {
    // Remember the last ID used, so IDs of deleted tasks are not reused
    const lastId = db
      .prepare("SELECT seq FROM sqlite_sequence WHERE name = 'tasks'")
      .get();

    db.exec(`CREATE TABLE tasks_new (${TASK_COLUMNS})`);
    db.exec(`
      INSERT INTO tasks_new (id, user_id, title, description, status, created_at)
      SELECT id, user_id, title, description, status, created_at FROM tasks
    `);
    db.exec("DROP TABLE tasks");
    db.exec("ALTER TABLE tasks_new RENAME TO tasks");

    if (lastId) {
      db.prepare("DELETE FROM sqlite_sequence WHERE name = 'tasks'").run();
      db.prepare("INSERT INTO sqlite_sequence (name, seq) VALUES ('tasks', ?)").run(
        lastId.seq
      );
    }
  });

  upgradeTasksTable();
  console.log("Database upgraded: added priority and due_date to tasks.");
}

// Share this one connection with server.js
module.exports = db;
