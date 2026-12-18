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

// Tasks table: each task belongs to one user
db.exec(`
  CREATE TABLE IF NOT EXISTS tasks (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER NOT NULL,
    title       TEXT NOT NULL,
    description TEXT,
    status      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed')),
    created_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )
`);

// Share this one connection with server.js
module.exports = db;
