// ============================================================
// Student Task Manager - Backend Server (Part 1: server + health check)
// ============================================================

// 1. Load environment variables from .env (must be done first)
require("dotenv").config();

// 2. Import the packages and our own database file
const express = require("express");
const cors = require("cors");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const db = require("./db"); // existing database connection

// 3. Create the Express application
const app = express();

// ------------------------------------------------------------
// SETTINGS YOU MAY NEED TO CHANGE
// ------------------------------------------------------------
// Copy the origin from your browser's address bar when the frontend is open
// with Live Server. Include only http://host:port (no page path, no final "/").
// Use the same host name (localhost or 127.0.0.1) as the address bar shows.
const FRONTEND_ORIGIN = "http://127.0.0.1:5500"; // <-- CHANGE THE PORT HERE IF NEEDED

const PORT = process.env.PORT || 3000;

// ------------------------------------------------------------
// MIDDLEWARE (must come BEFORE the routes)
// ------------------------------------------------------------

// Read JSON sent in request bodies (makes req.body available)
app.use(express.json());

// Allow the Live Server frontend to talk to this backend.
// credentials: true is needed so the browser can send the session cookie.
app.use(
  cors({
    origin: FRONTEND_ORIGIN,
    credentials: true,
  })
);

// Create and manage login sessions
app.use(
  session({
    secret: process.env.SESSION_SECRET, // from .env
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true, // JavaScript in the browser cannot read the cookie
      sameSite: "lax",
      secure: false, // false because local development uses http, not https
    },
  })
);

// ------------------------------------------------------------
// ROUTES
// ------------------------------------------------------------

// Health check: confirms the backend is running
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", message: "Backend server is running" });
});

// Register: create a new user account
app.post("/api/register", async (req, res) => {
  try {
    const { name, email, password } = req.body || {}; // || {} avoids a crash when no body is sent

    // 1. All fields must be provided and must be text
    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      return res
        .status(400)
        .json({ message: "Name, email and password are required." });
    }

    // 2. Clean the input (same email cleaning as login, so they always match)
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName === "" || cleanEmail === "" || password === "") {
      return res
        .status(400)
        .json({ message: "Name, email and password are required." });
    }

    // 3. Very simple email check: text, an @, then text with a dot
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ message: "Please enter a valid email." });
    }

    // 4. Password must be at least 6 characters
    if (password.length < 6) {
      return res
        .status(400)
        .json({ message: "Password must be at least 6 characters." });
    }

    // 5. Reject an email that is already registered
    const existingUser = db
      .prepare("SELECT id FROM users WHERE email = ?")
      .get(cleanEmail);

    if (existingUser) {
      return res.status(409).json({ message: "Email is already registered." });
    }

    // 6. Hash the password (10 = how much work bcrypt does; never store the plain password)
    const passwordHash = await bcrypt.hash(password, 10);

    // 7. Save the new user
    const result = db
      .prepare("INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)")
      .run(cleanName, cleanEmail, passwordHash);

    // 8. Reply with safe user details only (no password or hash)
    res.status(201).json({
      message: "Registration successful.",
      user: { id: result.lastInsertRowid, name: cleanName, email: cleanEmail },
    });
  } catch (error) {
    // Two requests with the same email at the same moment can pass step 5;
    // the database's UNIQUE rule then stops the second one.
    if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
      return res.status(409).json({ message: "Email is already registered." });
    }
    console.error("Register error:", error);
    res.status(500).json({ message: "Something went wrong. Please try again." });
  }
});

// Login: check email + password, then start a logged-in session
app.post("/api/login", async (req, res) => {
  try {
    const { email, password } = req.body || {}; // || {} avoids a crash when no body is sent

    // 1. Both fields must be provided and must be text
    if (typeof email !== "string" || typeof password !== "string") {
      return res
        .status(400)
        .json({ message: "Email and password are required." });
    }

    // 2. Clean the email: remove extra spaces and use lowercase
    const cleanEmail = email.trim().toLowerCase();

    if (cleanEmail === "" || password === "") {
      return res
        .status(400)
        .json({ message: "Email and password are required." });
    }

    // 3. Find the user. The ? is a placeholder, so the email is never
    //    pasted into the SQL text (this prevents SQL injection).
    //    better-sqlite3 is synchronous, so no await is needed here.
    const user = db
      .prepare("SELECT id, name, email, password_hash FROM users WHERE email = ?")
      .get(cleanEmail);

    // 4. No user with this email
    //    (same message as a wrong password, so we do not reveal which emails exist)
    if (!user) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    // 5. Compare the typed password with the stored hash
    const passwordMatches = await bcrypt.compare(password, user.password_hash);

    if (!passwordMatches) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    // 6. Credentials are correct: create a brand-new session.
    //    regenerate() uses a callback, so we wrap it in a Promise to use await.
    await new Promise((resolve, reject) => {
      req.session.regenerate((err) => (err ? reject(err) : resolve()));
    });

    // 7. Remember who is logged in (only the ID, never the password)
    req.session.userId = user.id;

    // 8. Save the session now, so it is stored before we reply.
    //    save() also uses a callback, so we wrap it in a Promise.
    await new Promise((resolve, reject) => {
      req.session.save((err) => (err ? reject(err) : resolve()));
    });

    // 9. Send back safe user details only
    res.json({
      message: "Login successful.",
      user: { id: user.id, name: user.name, email: user.email },
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ message: "Something went wrong. Please try again." });
  }
});

// Get the currently logged-in user
app.get("/api/me", (req, res) => {
  try {
    // 1. No userId in the session means nobody is logged in
    if (!req.session.userId) {
      return res.status(401).json({ message: "Not logged in." });
    }

    // 2. Look the user up by the ID stored in the session (never password_hash)
    const user = db
      .prepare("SELECT id, name, email FROM users WHERE id = ?")
      .get(req.session.userId);

    // 3. The session points to a user that no longer exists: remove the session
    if (!user) {
      req.session.destroy((err) => {
        if (err) {
          console.error("Session destroy error:", err);
          return res
            .status(500)
            .json({ message: "Something went wrong. Please try again." });
        }
        res.status(401).json({ message: "Not logged in." });
      });
      return;
    }

    // 4. Send back safe user details
    res.json({ user: { id: user.id, name: user.name, email: user.email } });
  } catch (error) {
    console.error("Get current user error:", error);
    res.status(500).json({ message: "Something went wrong. Please try again." });
  }
});

// Logout: end the current session
app.post("/api/logout", (req, res) => {
  // 1. Delete the session from the server
  req.session.destroy((err) => {
    if (err) {
      console.error("Logout error:", err);
      return res
        .status(500)
        .json({ message: "Could not log out. Please try again." });
    }

    // 2. Remove the cookie from the browser. The name is express-session's
    //    default ("connect.sid") and the options match our session settings.
    res.clearCookie("connect.sid", {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: false,
    });

    // 3. Confirm to the frontend
    res.json({ message: "Logged out successfully." });
  });
});

// ------------------------------------------------------------
// TASK ROUTES (login required)
// ------------------------------------------------------------

// Middleware: lets the request continue only if the user is logged in.
// The user's ID always comes from the session, never from the browser.
function requireLogin(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ message: "Not logged in." });
  }
  next();
}

// The allowed task statuses and priorities (these match the rules in db.js)
const VALID_STATUSES = ["pending", "in_progress", "completed"];
const VALID_PRIORITIES = ["Low", "Medium", "High"];

// The task fields we send back to the browser
const TASK_FIELDS = "id, title, description, status, priority, due_date, created_at";

const STATUS_ERROR = "Status must be 'pending', 'in_progress' or 'completed'.";
const PRIORITY_ERROR = "Priority must be 'Low', 'Medium' or 'High'.";
const DUE_DATE_ERROR = "Due date must be a real date in the format YYYY-MM-DD.";

// Is this a real calendar date written as YYYY-MM-DD?
// Past dates are allowed, because a task can be overdue.
function isValidDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  // JavaScript turns "2026-02-31" into a date in March, so we convert it
  // back to text and check that nothing changed
  const date = new Date(value + "T00:00:00Z");
  return !isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

// Get all tasks that belong to the logged-in user (newest first)
app.get("/api/tasks", requireLogin, (req, res) => {
  try {
    const tasks = db
      .prepare(`SELECT ${TASK_FIELDS} FROM tasks WHERE user_id = ? ORDER BY id DESC`)
      .all(req.session.userId);

    res.json({ tasks });
  } catch (error) {
    console.error("Get tasks error:", error);
    res.status(500).json({ message: "Something went wrong. Please try again." });
  }
});

// Create a new task for the logged-in user
app.post("/api/tasks", requireLogin, (req, res) => {
  try {
    // || {} avoids a crash when no body is sent
    const { title, description, status, priority, due_date } = req.body || {};

    // 1. Title is required and must not be empty
    if (typeof title !== "string" || title.trim() === "") {
      return res.status(400).json({ message: "Task title is required." });
    }

    // 2. Description is optional (must be text if given)
    if (description !== undefined && typeof description !== "string") {
      return res.status(400).json({ message: "Description must be text." });
    }

    // 3. Status is optional and defaults to "pending"
    const newStatus = status === undefined ? "pending" : status;
    if (!VALID_STATUSES.includes(newStatus)) {
      return res.status(400).json({ message: STATUS_ERROR });
    }

    // 4. Priority is optional and defaults to "Medium"
    const newPriority = priority === undefined ? "Medium" : priority;
    if (!VALID_PRIORITIES.includes(newPriority)) {
      return res.status(400).json({ message: PRIORITY_ERROR });
    }

    // 5. Due date is optional. Nothing, null or "" means no due date.
    const newDueDate = due_date === undefined || due_date === "" ? null : due_date;
    if (newDueDate !== null && !isValidDate(newDueDate)) {
      return res.status(400).json({ message: DUE_DATE_ERROR });
    }

    // 6. Save the task. user_id comes from the session.
    const result = db
      .prepare(
        "INSERT INTO tasks (user_id, title, description, status, priority, due_date) VALUES (?, ?, ?, ?, ?, ?)"
      )
      .run(
        req.session.userId,
        title.trim(),
        (description || "").trim(),
        newStatus,
        newPriority,
        newDueDate
      );

    // 7. Read the saved task back so the reply includes created_at
    const task = db
      .prepare(`SELECT ${TASK_FIELDS} FROM tasks WHERE id = ?`)
      .get(result.lastInsertRowid);

    res.status(201).json({ message: "Task created.", task });
  } catch (error) {
    console.error("Create task error:", error);
    res.status(500).json({ message: "Something went wrong. Please try again." });
  }
});

// Update a task (any of its fields) - only your own tasks
app.put("/api/tasks/:id", requireLogin, (req, res) => {
  try {
    // 1. The task ID in the URL must be a whole number
    if (!/^\d+$/.test(req.params.id)) {
      return res.status(400).json({ message: "Invalid task ID." });
    }
    const taskId = Number(req.params.id);

    // 2. Find the task, but only if it belongs to the logged-in user.
    //    Someone else's task gives the same 404 as a task that doesn't exist.
    const task = db
      .prepare(`SELECT ${TASK_FIELDS} FROM tasks WHERE id = ? AND user_id = ?`)
      .get(taskId, req.session.userId);

    if (!task) {
      return res.status(404).json({ message: "Task not found." });
    }

    // 3. Use the new value if it was sent, otherwise keep the old one
    // || {} avoids a crash when no body is sent
    const { title, description, status, priority, due_date } = req.body || {};
    let newTitle = task.title;
    let newDescription = task.description;
    let newStatus = task.status;
    let newPriority = task.priority;
    let newDueDate = task.due_date;

    if (title !== undefined) {
      if (typeof title !== "string" || title.trim() === "") {
        return res.status(400).json({ message: "Task title cannot be empty." });
      }
      newTitle = title.trim();
    }

    if (description !== undefined) {
      if (typeof description !== "string") {
        return res.status(400).json({ message: "Description must be text." });
      }
      newDescription = description.trim();
    }

    if (status !== undefined) {
      if (!VALID_STATUSES.includes(status)) {
        return res.status(400).json({ message: STATUS_ERROR });
      }
      newStatus = status;
    }

    if (priority !== undefined) {
      if (!VALID_PRIORITIES.includes(priority)) {
        return res.status(400).json({ message: PRIORITY_ERROR });
      }
      newPriority = priority;
    }

    // Sending null or "" removes the due date
    if (due_date !== undefined) {
      if (due_date === null || due_date === "") {
        newDueDate = null;
      } else if (isValidDate(due_date)) {
        newDueDate = due_date;
      } else {
        return res.status(400).json({ message: DUE_DATE_ERROR });
      }
    }

    // 4. Save the changes (again checking the owner in the WHERE part)
    db.prepare(
      "UPDATE tasks SET title = ?, description = ?, status = ?, priority = ?, due_date = ? WHERE id = ? AND user_id = ?"
    ).run(
      newTitle,
      newDescription,
      newStatus,
      newPriority,
      newDueDate,
      taskId,
      req.session.userId
    );

    // 5. Return the updated task
    const updated = db
      .prepare(`SELECT ${TASK_FIELDS} FROM tasks WHERE id = ?`)
      .get(taskId);

    res.json({ message: "Task updated.", task: updated });
  } catch (error) {
    console.error("Update task error:", error);
    res.status(500).json({ message: "Something went wrong. Please try again." });
  }
});

// Delete a task - only your own tasks
app.delete("/api/tasks/:id", requireLogin, (req, res) => {
  try {
    if (!/^\d+$/.test(req.params.id)) {
      return res.status(400).json({ message: "Invalid task ID." });
    }

    // The WHERE ... AND user_id = ? part makes sure you can only delete your own
    const result = db
      .prepare("DELETE FROM tasks WHERE id = ? AND user_id = ?")
      .run(Number(req.params.id), req.session.userId);

    // changes = how many rows were deleted (0 means not found or not yours)
    if (result.changes === 0) {
      return res.status(404).json({ message: "Task not found." });
    }

    res.json({ message: "Task deleted." });
  } catch (error) {
    console.error("Delete task error:", error);
    res.status(500).json({ message: "Something went wrong. Please try again." });
  }
});

// ------------------------------------------------------------
// START THE SERVER
// ------------------------------------------------------------
app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});
