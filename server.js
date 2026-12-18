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
    const { name, email, password } = req.body;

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
    const { email, password } = req.body;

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
// START THE SERVER
// ------------------------------------------------------------
app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});
