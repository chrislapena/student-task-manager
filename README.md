# Student Task Manager

A full-stack web application where students can register, log in and manage their personal tasks, with priorities, due dates, overdue tracking, filtering and sorting.

## Features

- User registration, login and logout with session cookies
- Protected dashboard: visitors who are not logged in are sent to the login page
- Add, view, edit and delete tasks
- Task status: Pending, In Progress or Completed
- Search tasks by title or description, and filter by status

### New in this version

- **Priority:** Low, Medium or High, shown as a colored badge, editable, with a priority filter
- **Due dates:** optional, editable, with overdue tasks highlighted in red
- **Sorting:** newest first, oldest first, due date (earliest first) or priority (high to low)
- **Dashboard cards:** Total, Pending, In Progress, Completed, Overdue and High Priority
- **Validation:** title, status, priority and due date are checked by the server, and the forms show errors
- **Safe database upgrade:** existing tasks are kept and given Medium priority and no due date

A task is **overdue** when its due date is before today and it is not completed. The High Priority card counts all High tasks, including completed ones.

## Technologies

| Area           | Technology                        |
| -------------- | --------------------------------- |
| Frontend       | HTML, CSS, JavaScript             |
| Backend        | Node.js, Express.js               |
| Database       | SQLite with better-sqlite3        |
| Authentication | bcryptjs, express-session         |
| Configuration  | dotenv                            |
| Other          | cors, Git, GitHub                 |

## Project Structure

```text
student-task-manager/
├── public/
│   ├── index.html        # Register and login page
│   ├── dashboard.html    # Task dashboard
│   ├── style.css         # Styles for both pages
│   ├── auth.js           # Register and login logic
│   └── dashboard.js      # Tasks, filters, sorting and logout
├── db.js                 # Database connection, tables and upgrade
├── server.js             # Express server and API routes
├── .env.example          # Sample settings
├── package.json          # Project details and dependencies
└── package-lock.json     # Exact dependency versions
```

## Installation

You need [Node.js](https://nodejs.org/) installed.

```bash
git clone https://github.com/chrislapena/student-task-manager.git
cd student-task-manager
npm install
```

## Environment Configuration

Create a file named `.env` in the project folder, using `.env.example` as a guide:

```env
PORT=3000
SESSION_SECRET=replace_with_a_long_random_value
```

- `PORT` is the backend port.
- `SESSION_SECRET` signs the session cookie. Keep it private.

`.env`, the database file and `node_modules/` are not uploaded to GitHub.

## Running the App

**1. Start the backend:**

```bash
node server.js
```

It runs at `http://localhost:3000`. The database file `database.db` is created automatically.

**2. Start the frontend:** install the **Live Server** extension, right-click `public/index.html` and choose **Open with Live Server**.

**3. Check the addresses.** The frontend and backend must agree:

- `FRONTEND_ORIGIN` in `server.js` must match the Live Server address (default `http://127.0.0.1:5500`).
- `API_URL` in `public/auth.js` and `public/dashboard.js` must point to the backend (default `http://127.0.0.1:3000`).
- Open the frontend with `127.0.0.1`, not `localhost`, or the login cookie will not be sent.

Restarting the backend logs everyone out, because sessions are kept in memory.

## API

All request bodies and responses are JSON.

| Method | Endpoint         | Purpose                     | Login required |
| ------ | ---------------- | --------------------------- | -------------- |
| GET    | `/api/health`    | Check the server is running | No             |
| POST   | `/api/register`  | Create an account           | No             |
| POST   | `/api/login`     | Log in                      | No             |
| POST   | `/api/logout`    | Log out                     | No             |
| GET    | `/api/me`        | Get the logged-in user      | Yes            |
| GET    | `/api/tasks`     | List your tasks             | Yes            |
| POST   | `/api/tasks`     | Create a task               | Yes            |
| PUT    | `/api/tasks/:id` | Update a task               | Yes            |
| DELETE | `/api/tasks/:id` | Delete a task               | Yes            |

### Request bodies

**Register**

```json
{ "name": "Alex", "email": "alex@example.com", "password": "at-least-6-characters" }
```

**Login**

```json
{ "email": "alex@example.com", "password": "at-least-6-characters" }
```

**Create a task** (only `title` is required)

```json
{
  "title": "Science essay",
  "description": "First draft",
  "status": "pending",
  "priority": "High",
  "due_date": "2026-12-31"
}
```

**Update a task:** send only the fields you want to change. Send `"due_date": null` to remove a due date.

```json
{ "status": "completed", "priority": "Low" }
```

### Field rules

| Field      | Rule                                           | Default   |
| ---------- | ---------------------------------------------- | --------- |
| `title`    | Text, not empty                                |           |
| `status`   | `pending`, `in_progress` or `completed`        | `pending` |
| `priority` | `Low`, `Medium` or `High`                      | `Medium`  |
| `due_date` | A real date as `YYYY-MM-DD`; past dates are OK | none      |

### Status codes

| Code | Meaning                                |
| ---- | -------------------------------------- |
| 200  | Success                                |
| 201  | Created                                |
| 400  | Invalid data                           |
| 401  | Not logged in, or wrong login details  |
| 404  | Task not found (or it is not yours)    |
| 409  | Email already registered               |
| 500  | Server error                           |

## Database

| `users`         | `tasks`                               |
| --------------- | ------------------------------------- |
| `id`            | `id`                                  |
| `name`          | `user_id` (refers to `users.id`)      |
| `email`         | `title`, `description`                |
| `password_hash` | `status`, `priority`, `due_date`      |
|                 | `created_at`                          |

One user has many tasks. When `db.js` finds an older `tasks` table without priority, it copies every task into a new table inside a transaction, so no data is lost.

## Security

- Passwords are stored only as bcrypt hashes.
- The user's ID comes from the session, never from the browser, so users can only access their own tasks.
- All database queries use parameters.
- Session cookies are `httpOnly`. The `secure` setting is off for local development and should be on when using HTTPS.
