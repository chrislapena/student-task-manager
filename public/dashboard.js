// ============================================================
// Student Task Manager - Dashboard (dashboard.html)
// ============================================================

// Address of our backend (same host style as Live Server so cookies work)
const API_URL = "http://127.0.0.1:3000";

// Get the page elements we need
const userNameEl = document.getElementById("user-name");
const logoutButton = document.getElementById("logout-button");
const totalCountEl = document.getElementById("total-count");
const pendingCountEl = document.getElementById("pending-count");
const inProgressCountEl = document.getElementById("in-progress-count");
const completedCountEl = document.getElementById("completed-count");
const overdueCountEl = document.getElementById("overdue-count");
const highPriorityCountEl = document.getElementById("high-priority-count");
const addTaskForm = document.getElementById("add-task-form");
const addTaskButton = document.getElementById("add-task-button");
const taskTitleInput = document.getElementById("task-title");
const taskDescriptionInput = document.getElementById("task-description");
const taskPriorityInput = document.getElementById("task-priority");
const taskDueDateInput = document.getElementById("task-due-date");
const taskMessage = document.getElementById("task-message");
const searchInput = document.getElementById("search-input");
const statusFilter = document.getElementById("status-filter");
const priorityFilter = document.getElementById("priority-filter");
const sortOrder = document.getElementById("sort-order");
const taskList = document.getElementById("task-list");
const emptyMessage = document.getElementById("empty-message");
const taskTemplate = document.getElementById("task-template");

// All of the user's tasks are kept here. The screen is drawn from this list.
let allTasks = [];

// The ID of the task being edited right now (null if none)
let editingTaskId = null;

// ------------------------------------------------------------
// Helpers
// ------------------------------------------------------------

// Send a request to the backend and return { ok, result }.
// credentials: "include" sends our login cookie with the request.
async function api(method, path, data) {
  const options = {
    method: method,
    credentials: "include",
    headers: {},
  };

  if (data !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(data);
  }

  const response = await fetch(API_URL + path, options);

  // If the session has ended, go back to the login page
  if (response.status === 401) {
    window.location.href = "index.html";
    throw new Error("Not logged in");
  }

  // If the reply is not JSON, use an empty object instead of crashing
  const result = await response.json().catch(() => ({}));
  return { ok: response.ok, result: result };
}

// Show a message above the Add Task form. type is "success" or "error".
function showMessage(text, type) {
  taskMessage.textContent = text;
  taskMessage.className = "message message-" + type;
}

function clearMessage() {
  taskMessage.textContent = "";
  taskMessage.className = "message";
}

// Turn "in_progress" into "in progress" for display
function statusLabel(status) {
  return status.replace("_", " ");
}

// The database stores the time in UTC, e.g. "2026-12-18 18:36:23"
function formatDate(createdAt) {
  const date = new Date(createdAt.replace(" ", "T") + "Z");
  return "Created " + date.toLocaleDateString();
}

// Today's date as "YYYY-MM-DD" in the user's own time zone
function todayString() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return now.getFullYear() + "-" + month + "-" + day;
}

// Overdue = the due date has passed AND the task is not completed.
// A task due today is not overdue yet.
// Dates written as YYYY-MM-DD can be compared as text.
function isOverdue(task) {
  return (
    task.due_date !== null &&
    task.due_date < todayString() &&
    task.status !== "completed"
  );
}

// Show "2026-12-20" the way the user's computer writes dates
function formatDueDate(dueDate) {
  const [year, month, day] = dueDate.split("-").map(Number);
  return "Due " + new Date(year, month - 1, day).toLocaleDateString();
}

// Check a date input. Returns an error message, or "" if it is fine.
// badInput is true when the date is only partly typed or does not exist.
function dueDateError(input) {
  if (input.validity.badInput) {
    return "Please enter a complete, real due date.";
  }
  if (input.value !== "" && !/^\d{4}-\d{2}-\d{2}$/.test(input.value)) {
    return "Please enter a due date with a 4-digit year.";
  }
  return "";
}

// Make a <select> with the given options. options is a list of [value, text].
function createSelect(options, selectedValue) {
  const select = document.createElement("select");
  options.forEach(([value, text]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = text;
    option.selected = value === selectedValue;
    select.append(option);
  });
  return select;
}

// Make a label and its field, wrapped like the other form fields
function createFormGroup(labelText, field, id) {
  const group = document.createElement("div");
  group.className = "form-group";
  const label = document.createElement("label");
  label.textContent = labelText;
  label.htmlFor = id;
  field.id = id;
  group.append(label, field);
  return group;
}

// ------------------------------------------------------------
// Drawing the screen
// ------------------------------------------------------------

// Update the summary cards (always counts ALL tasks, not just filtered)
function updateSummary() {
  const count = (status) =>
    allTasks.filter((task) => task.status === status).length;

  totalCountEl.textContent = allTasks.length;
  pendingCountEl.textContent = count("pending");
  inProgressCountEl.textContent = count("in_progress");
  completedCountEl.textContent = count("completed");
  overdueCountEl.textContent = allTasks.filter(isOverdue).length;
  highPriorityCountEl.textContent = allTasks.filter(
    (task) => task.priority === "High"
  ).length;
}

// Make one task card from the <template> in dashboard.html
function createTaskCard(task) {
  const card = taskTemplate.content.cloneNode(true).querySelector(".task-card");

  card.classList.add("status-" + task.status);
  card.querySelector(".task-title").textContent = task.title;
  card.querySelector(".task-description").textContent = task.description;
  card.querySelector(".task-date").textContent = formatDate(task.created_at);

  const badge = card.querySelector(".status-badge");
  badge.classList.add("status-" + task.status);
  badge.textContent = statusLabel(task.status);

  const priorityBadge = card.querySelector(".priority-badge");
  priorityBadge.classList.add("priority-" + task.priority.toLowerCase());
  priorityBadge.textContent = task.priority + " priority";

  if (task.due_date) {
    card.querySelector(".task-due").textContent = formatDueDate(task.due_date);
  }

  if (isOverdue(task)) {
    card.classList.add("is-overdue");
    card.querySelector(".overdue-badge").hidden = false;
  }

  // Remember which task each button belongs to
  card.querySelector(".task-edit-button").dataset.id = task.id;
  card.querySelector(".task-delete-button").dataset.id = task.id;

  return card;
}

// Make the card that is shown while a task is being edited.
// textContent / .value are used (never innerHTML) so task text cannot
// run as HTML.
function createEditCard(task) {
  const card = document.createElement("li");
  card.className = "task-card status-" + task.status;

  const main = document.createElement("div");
  main.className = "task-main";

  const form = document.createElement("form");
  form.className = "form";
  form.dataset.id = task.id;

  // Title
  const titleInput = document.createElement("input");
  titleInput.type = "text";
  titleInput.className = "edit-title";
  titleInput.value = task.title;

  // Description
  const descInput = document.createElement("textarea");
  descInput.className = "edit-description";
  descInput.rows = 3;
  descInput.value = task.description;

  // Status
  const statusSelect = createSelect(
    [
      ["pending", "Pending"],
      ["in_progress", "In Progress"],
      ["completed", "Completed"],
    ],
    task.status
  );
  statusSelect.className = "edit-status";

  // Priority
  const prioritySelect = createSelect(
    [
      ["Low", "Low"],
      ["Medium", "Medium"],
      ["High", "High"],
    ],
    task.priority
  );
  prioritySelect.className = "edit-priority";

  // Due date (clear the box to remove it)
  const dueInput = document.createElement("input");
  dueInput.type = "date";
  dueInput.className = "edit-due-date";
  dueInput.value = task.due_date || "";

  // Save and Cancel buttons
  const actions = document.createElement("div");
  actions.className = "task-actions";
  const saveButton = document.createElement("button");
  saveButton.type = "submit";
  saveButton.className = "btn btn-small btn-primary";
  saveButton.textContent = "Save";
  const cancelButton = document.createElement("button");
  cancelButton.type = "button";
  cancelButton.className = "btn btn-small btn-outline task-cancel-button";
  cancelButton.textContent = "Cancel";
  actions.append(saveButton, cancelButton);

  form.append(
    createFormGroup("Title", titleInput, "edit-title-" + task.id),
    createFormGroup("Description", descInput, "edit-description-" + task.id),
    createFormGroup("Status", statusSelect, "edit-status-" + task.id),
    createFormGroup("Priority", prioritySelect, "edit-priority-" + task.id),
    createFormGroup("Due date", dueInput, "edit-due-date-" + task.id),
    actions
  );
  main.append(form);
  card.append(main);
  return card;
}

// Used to sort by priority: a bigger number comes first
const PRIORITY_RANK = { High: 3, Medium: 2, Low: 1 };

// One compare function for each choice in the "Sort by" box.
// A negative result puts task "a" first. A bigger id means a newer task.
const SORTERS = {
  newest: (a, b) => b.id - a.id,
  oldest: (a, b) => a.id - b.id,
  due: (a, b) => {
    // Tasks without a due date go to the bottom
    const first = a.due_date || "9999-99-99";
    const second = b.due_date || "9999-99-99";
    return first.localeCompare(second) || b.id - a.id;
  },
  // Same priority: newest first
  priority: (a, b) =>
    PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority] || b.id - a.id,
};

// Draw the task list: search and filters first, then sort what is left
function renderTasks() {
  const searchText = searchInput.value.trim().toLowerCase();
  const chosenStatus = statusFilter.value;
  const chosenPriority = priorityFilter.value;

  const visibleTasks = allTasks.filter((task) => {
    const matchesStatus = chosenStatus === "all" || task.status === chosenStatus;
    const matchesSearch =
      task.title.toLowerCase().includes(searchText) ||
      task.description.toLowerCase().includes(searchText);
    const matchesPriority =
      chosenPriority === "all" || task.priority === chosenPriority;
    return matchesStatus && matchesPriority && matchesSearch;
  });

  // visibleTasks is a new list, so sorting it does not change allTasks
  visibleTasks.sort(SORTERS[sortOrder.value]);

  // Clear the list, then add one card per task
  taskList.innerHTML = "";
  visibleTasks.forEach((task) => {
    if (task.id === editingTaskId) {
      taskList.append(createEditCard(task));
    } else {
      taskList.append(createTaskCard(task));
    }
  });

  // Show a message when there is nothing to display
  if (visibleTasks.length === 0) {
    emptyMessage.textContent =
      allTasks.length === 0
        ? "No tasks yet. Add your first task to get started."
        : "No tasks match your search or filter.";
    emptyMessage.classList.remove("hidden");
  } else {
    emptyMessage.classList.add("hidden");
  }

  updateSummary();
}

// ------------------------------------------------------------
// Loading data when the page opens
// ------------------------------------------------------------
async function loadDashboard() {
  try {
    // 1. Who is logged in? (A 401 sends us to the login page.)
    const me = await api("GET", "/api/me");
    userNameEl.textContent = me.result.user.name;

    // 2. Load this user's tasks
    const tasks = await api("GET", "/api/tasks");
    allTasks = tasks.result.tasks || [];
    renderTasks();
  } catch (error) {
    if (error.message !== "Not logged in") {
      showMessage("Cannot reach the server. Is the backend running?", "error");
    }
  }
}

// ------------------------------------------------------------
// Add a task
// ------------------------------------------------------------
addTaskForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearMessage();

  const title = taskTitleInput.value.trim();
  const description = taskDescriptionInput.value.trim();
  const priority = taskPriorityInput.value;
  const due_date = taskDueDateInput.value;

  if (title === "") {
    showMessage("Please enter a task title.", "error");
    return;
  }

  if (dueDateError(taskDueDateInput)) {
    showMessage(dueDateError(taskDueDateInput), "error");
    return;
  }

  addTaskButton.disabled = true;

  try {
    const { ok, result } = await api("POST", "/api/tasks", {
      title,
      description,
      priority,
      due_date,
    });

    if (!ok) {
      showMessage(result.message || "Could not add the task.", "error");
      return;
    }

    // Put the new task at the top, like the server's newest-first order
    allTasks.unshift(result.task);
    addTaskForm.reset();
    renderTasks();
    showMessage("Task added.", "success");
  } catch (error) {
    if (error.message !== "Not logged in") {
      showMessage("Cannot reach the server. Is the backend running?", "error");
    }
  } finally {
    addTaskButton.disabled = false;
  }
});

// ------------------------------------------------------------
// Search, filter and sort (redraw the list when they change)
// ------------------------------------------------------------
searchInput.addEventListener("input", renderTasks);
statusFilter.addEventListener("change", renderTasks);
priorityFilter.addEventListener("change", renderTasks);
sortOrder.addEventListener("change", renderTasks);

// ------------------------------------------------------------
// Edit and delete buttons
// One listener on the whole list handles every task's buttons.
// ------------------------------------------------------------
taskList.addEventListener("click", async (event) => {
  // Edit: show the edit form for this task
  const editButton = event.target.closest(".task-edit-button");
  if (editButton) {
    editingTaskId = Number(editButton.dataset.id);
    clearMessage();
    renderTasks();
    return;
  }

  // Cancel: go back without saving
  if (event.target.closest(".task-cancel-button")) {
    editingTaskId = null;
    renderTasks();
    return;
  }

  // Delete: ask first, then remove the task
  const deleteButton = event.target.closest(".task-delete-button");
  if (deleteButton) {
    const taskId = Number(deleteButton.dataset.id);

    if (!window.confirm("Delete this task? This cannot be undone.")) {
      return;
    }

    try {
      const { ok, result } = await api("DELETE", "/api/tasks/" + taskId);

      if (!ok) {
        showMessage(result.message || "Could not delete the task.", "error");
        return;
      }

      allTasks = allTasks.filter((task) => task.id !== taskId);
      renderTasks();
      showMessage("Task deleted.", "success");
    } catch (error) {
      if (error.message !== "Not logged in") {
        showMessage("Cannot reach the server. Is the backend running?", "error");
      }
    }
  }
});

// Save: submit the edit form
taskList.addEventListener("submit", async (event) => {
  event.preventDefault();

  const form = event.target;
  const taskId = Number(form.dataset.id);
  const title = form.querySelector(".edit-title").value.trim();
  const description = form.querySelector(".edit-description").value.trim();
  const status = form.querySelector(".edit-status").value;
  const priority = form.querySelector(".edit-priority").value;
  const dueInput = form.querySelector(".edit-due-date");
  const due_date = dueInput.value;

  if (title === "") {
    showMessage("Task title cannot be empty.", "error");
    return;
  }

  if (dueDateError(dueInput)) {
    showMessage(dueDateError(dueInput), "error");
    return;
  }

  try {
    const { ok, result } = await api("PUT", "/api/tasks/" + taskId, {
      title,
      description,
      status,
      priority,
      due_date,
    });

    if (!ok) {
      showMessage(result.message || "Could not update the task.", "error");
      return;
    }

    // Replace the old task with the updated one from the server
    allTasks = allTasks.map((task) => (task.id === taskId ? result.task : task));
    editingTaskId = null;
    renderTasks();
    showMessage("Task updated.", "success");
  } catch (error) {
    if (error.message !== "Not logged in") {
      showMessage("Cannot reach the server. Is the backend running?", "error");
    }
  }
});

// ------------------------------------------------------------
// Logout
// ------------------------------------------------------------
logoutButton.addEventListener("click", async () => {
  try {
    await api("POST", "/api/logout");
  } catch (error) {
    // Ignore: we leave the page either way
  }
  window.location.href = "index.html";
});

// Start
loadDashboard();
