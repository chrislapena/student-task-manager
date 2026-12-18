// ============================================================
// Student Task Manager - Login and Registration (index.html)
// ============================================================

// Address of our backend. Use 127.0.0.1 (not localhost) so it matches the
// Live Server address and the session cookie works. Change the port here
// if your backend runs on a different one.
const API_URL = "http://127.0.0.1:3000";

// Get the page elements we need
const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");
const loginButton = document.getElementById("login-button");
const registerButton = document.getElementById("register-button");
const authMessage = document.getElementById("auth-message");
const loginTab = document.getElementById("tab-login");
const registerTab = document.getElementById("tab-register");

// Show a message above the forms. type is "success" or "error".
function showMessage(text, type) {
  authMessage.textContent = text;
  authMessage.className = "message message-" + type;
}

// Remove the message
function clearMessage() {
  authMessage.textContent = "";
  authMessage.className = "message";
}

// Send data to the backend and return the status code and the JSON reply.
// credentials: "include" lets the browser store and send the session cookie.
async function sendToServer(path, data) {
  const response = await fetch(API_URL + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(data),
  });

  // If the reply is not JSON, use an empty object instead of crashing
  const result = await response.json().catch(() => ({}));
  return { ok: response.ok, result: result };
}

// Clear old messages when the user switches between Login and Register
loginTab.addEventListener("change", clearMessage);
registerTab.addEventListener("change", clearMessage);

// ---------- Login ----------
loginForm.addEventListener("submit", async (event) => {
  // Stop the browser from reloading the page and putting the data in the URL
  event.preventDefault();
  clearMessage();

  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;

  if (email === "" || password === "") {
    showMessage("Please enter your email and password.", "error");
    return;
  }

  // Disable the button so it cannot be clicked twice
  loginButton.disabled = true;

  try {
    const { ok, result } = await sendToServer("/api/login", { email, password });

    if (!ok) {
      showMessage(result.message || "Login failed. Please try again.", "error");
      return;
    }

    // Logged in: go to the dashboard
    window.location.href = "dashboard.html";
  } catch (error) {
    // fetch fails like this when the backend is not running
    showMessage("Cannot reach the server. Is the backend running?", "error");
  } finally {
    loginButton.disabled = false;
  }
});

// ---------- Registration ----------
registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearMessage();

  const name = document.getElementById("register-name").value.trim();
  const email = document.getElementById("register-email").value.trim();
  const password = document.getElementById("register-password").value;

  if (name === "" || email === "" || password === "") {
    showMessage("Please fill in your name, email and password.", "error");
    return;
  }

  if (password.length < 6) {
    showMessage("Password must be at least 6 characters.", "error");
    return;
  }

  registerButton.disabled = true;

  try {
    const { ok, result } = await sendToServer("/api/register", {
      name,
      email,
      password,
    });

    if (!ok) {
      showMessage(
        result.message || "Registration failed. Please try again.",
        "error"
      );
      return;
    }

    // Account created: switch to the Login tab and fill in the email
    registerForm.reset();
    loginTab.checked = true;
    document.getElementById("login-email").value = email;
    showMessage("Account created! Please log in.", "success");
  } catch (error) {
    showMessage("Cannot reach the server. Is the backend running?", "error");
  } finally {
    registerButton.disabled = false;
  }
});
