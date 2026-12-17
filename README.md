# Student Task Manager

A full-stack web application where students can register, log in and manage their personal tasks.

> **Project status: Planned.** The features, API endpoints and phases below describe the intended design. They are not completed yet.

## Features (Planned)

- [ ] User registration, login and logout
- [ ] Protected dashboard (only for logged-in users)
- [ ] Add, view, edit and delete tasks
- [ ] Mark tasks as pending or completed
- [ ] Search and filter tasks
- [ ] Dashboard task summary

## Technology Stack

| Area                  | Technology                 |
| --------------------- | -------------------------- |
| Frontend              | HTML, CSS, JavaScript      |
| Backend               | Node.js, Express.js        |
| Database              | SQLite with better-sqlite3 |
| Authentication        | bcryptjs, express-session  |
| Configuration         | dotenv                     |
| Cross-origin requests | cors                       |
| Tools                 | Antigravity, Git, GitHub   |

## Folder Structure

```text
student-task-manager/
├── public/
│   ├── index.html        # Register and login page
│   ├── dashboard.html    # Task dashboard
│   ├── style.css         # Styles for all pages
│   ├── auth.js           # Register and login logic
│   └── dashboard.js      # Task and logout logic
├── db.js                 # Database connection and tables
├── server.js             # Express server and API routes
├── .env                  # Private settings (do not commit)
├── .env.example          # Sample settings (safe to commit)
├── .gitignore            # Files Git should ignore
├── README.md             # Project documentation
├── package.json          # Project details and dependencies
└── package-lock.json     # Exact dependency versions
```

`node_modules/` and the SQLite database file are generated automatically. Do not commit them.

## Database Design

### Users

| Column          | Description                               |
| --------------- | ----------------------------------------- |
| `id`            | Primary Key                               |
| `name`          | Student's name                            |
| `email`         | Login email (should be unique)            |
| `password_hash` | Hashed password, never the plain password |

### Tasks

| Column        | Description                           |
| ------------- | ------------------------------------- |
| `id`          | Primary Key                           |
| `user_id`     | Foreign Key that refers to `Users.id` |
| `title`       | Task title                            |
| `description` | Task details                          |
| `status`      | `pending` or `completed`              |
| `created_at`  | Date and time the task was created    |

### Relationship

One user can have many tasks, and each task belongs to one user.

```text
Users (id) 1 ──── many Tasks (user_id)
```

**Ownership rule:** Users can only access their own tasks. The server must get the user's ID from the logged-in session, never from data sent by the browser.

## Application Workflow

1. **Register:** The student enters a name, email and password. The server hashes the password and saves the user.
2. **Log in:** The server checks the email and password, then creates a session.
3. **Open the dashboard:** The page calls `GET /api/me`. Users who are not logged in return to the login page.
4. **Manage tasks:** The student adds, views, edits, deletes, searches and filters tasks.
5. **Log out:** The server ends the session and the student returns to the login page.

## API Endpoints (Planned)

| Method | Endpoint         | Purpose                          | Login required |
| ------ | ---------------- | -------------------------------- | -------------- |
| POST   | `/api/register`  | Create a new account             | No             |
| POST   | `/api/login`     | Log in and start a session       | No             |
| POST   | `/api/logout`    | End the current session          | Yes            |
| GET    | `/api/me`        | Get the logged-in user's details | Yes            |
| GET    | `/api/tasks`     | Get the user's own tasks         | Yes            |
| POST   | `/api/tasks`     | Create a task                    | Yes            |
| PUT    | `/api/tasks/:id` | Update a task or its status      | Yes            |
| DELETE | `/api/tasks/:id` | Delete a task                    | Yes            |

## Getting Started

### 1. Install the dependencies

You need [Node.js](https://nodejs.org/) installed. Run these commands in the project folder.

**Creating the project for the first time:**

```bash
npm init -y
npm install express cors better-sqlite3 bcryptjs express-session dotenv
```

**Using a cloned copy that already has `package.json`:**

```bash
npm install
```

### 2. Set the environment variables

Add these values to `.env`:

```env
PORT=3000
SESSION_SECRET=replace_with_a_long_random_value
```

- `PORT` is the port used by the backend.
- `SESSION_SECRET` is used to sign the session cookie. Keep it private.

Put the same variable names in `.env.example`, but never a real secret.

### 3. Start the backend

```bash
node server.js
```

With `PORT=3000`, the backend runs at `http://localhost:3000`. Press `Ctrl + C` to stop it.

### 4. Start the frontend

1. Install the **Live Server** extension in your editor.
2. Right-click `public/index.html` and select **Open with Live Server**.
3. Keep the backend running in the terminal.

### 5. Configure CORS

The frontend and backend run on different ports, so the browser treats them as different origins. The backend must allow the frontend's origin.

The Live Server port **may differ between computers**, so do not copy someone else's port:

1. Open the frontend and look at the browser's address bar.
2. Copy only the origin: `http://<host>:<port>`. Leave out the page path and the final `/`.
3. Set this value as the allowed origin in the CORS settings in `server.js`.
4. Restart the backend.

For login sessions to work:

- Enable `credentials` in the CORS settings.
- Use `credentials: "include"` in frontend `fetch` requests.
- Do not use `*` as the allowed origin, because it does not work with credentials.
- Use the same host name for both parts. `localhost` and `127.0.0.1` are treated as different hosts, and mixing them can stop the session cookie from working.

## Git and GitHub Workflow

Before the first commit, make sure `.gitignore` includes `node_modules/`, `.env` and the SQLite database file.

**First upload** (create an empty GitHub repository first):

```bash
git init
git add .
git status
git commit -m "Initial project setup"
git branch -M main
git remote add origin <your-repository-url>
git push -u origin main
```

Check the `git status` output to confirm that `.env` is not listed.

**For each new feature:**

```bash
git switch -c feature/task-list
git add .
git commit -m "Add task list"
git push -u origin feature/task-list
```

Then open a pull request on GitHub, review the changes and merge them into `main`.

## Development Phases (Planned)

- [ ] **Phase 1 – Setup:** Create the project files and install packages
- [ ] **Phase 2 – Database:** Create the Users and Tasks tables
- [ ] **Phase 3 – Authentication:** Build registration, login, logout and sessions
- [ ] **Phase 4 – Task API:** Build the protected task endpoints
- [ ] **Phase 5 – Frontend:** Build the pages and connect them to the API
- [ ] **Phase 6 – Extra features:** Add search, filters and the task summary
- [ ] **Phase 7 – Testing:** Complete the checklist and fix any issues

## Testing Checklist

### Authentication

- [ ] A new user can register
- [ ] A duplicate email is rejected
- [ ] Passwords are stored only as hashes
- [ ] Correct login details work and incorrect details are rejected
- [ ] The dashboard is blocked when logged out
- [ ] Logout ends the session

### Tasks

- [ ] A user can add, view, edit and delete tasks
- [ ] Empty task titles are rejected
- [ ] A task can be marked as pending or completed
- [ ] Search and filters show the correct tasks
- [ ] The dashboard summary shows the correct totals

### Security and setup

- [ ] Task endpoints reject users who are not logged in
- [ ] User A cannot view, edit or delete User B's tasks
- [ ] The frontend connects to the backend without CORS errors
- [ ] The user stays logged in after refreshing the page
- [ ] `.env` is not uploaded to GitHub
