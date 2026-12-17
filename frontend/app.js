const authForm = document.querySelector("#auth-form");
const modeSwitch = document.querySelector("#mode-switch");
const signupFields = document.querySelector("#signup-fields");
const fullNameInput = document.querySelector("#full-name");
const collegeNameInput = document.querySelector("#college-name");
const emailInput = document.querySelector("#email");
const passwordInput = document.querySelector("#password");
const passwordToggle = document.querySelector("#password-toggle");
const passwordHint = document.querySelector("#password-hint");
const forgotPasswordLink = document.querySelector("#forgot-password-link");
const submitButton = document.querySelector("#submit-button");
const submitLabel = document.querySelector("#submit-label");
const buttonArrow = document.querySelector(".button-arrow");
const spinner = document.querySelector("#spinner");
const notice = document.querySelector("#notice");
const formTitle = document.querySelector("#form-title");
const formSubtitle = document.querySelector("#form-subtitle");
const oauthOptions = document.querySelector("#oauth-options");
const authActions = document.querySelector("#auth-actions");
const emailActionPanel = document.querySelector("#email-action-panel");
const emailActionForm = document.querySelector("#email-action-form");
const actionEmailInput = document.querySelector("#action-email");
const emailActionTitle = document.querySelector("#email-action-title");
const emailActionDescription = document.querySelector("#email-action-description");
const emailActionSubmitLabel = document.querySelector("#email-action-submit-label");
const resetPanel = document.querySelector("#reset-panel");
const resetForm = document.querySelector("#reset-form");
const newPasswordInput = document.querySelector("#new-password");
const confirmPasswordInput = document.querySelector("#confirm-password");
const signedInState = document.querySelector("#signed-in-state");
const signedInEmail = document.querySelector("#signed-in-email");
const signedInMessage = document.querySelector("#signed-in-message");
const logoutButton = document.querySelector("#logout-button");
const profilePanel = document.querySelector("#profile-panel");
const profileForm = document.querySelector("#profile-form");
const profileFullNameInput = document.querySelector("#profile-full-name");
const profileCollegeNameInput = document.querySelector("#profile-college-name");
const profilePhoneInput = document.querySelector("#profile-phone");
const formFooter = document.querySelector("#form-footer");

let mode = "login";
let emailAction = "forgot-password";
let session = null;
let recoveryCredentials = null;

function showNotice(message, type = "error") {
  notice.textContent = message;
  notice.dataset.type = type;
  notice.hidden = false;
}

function clearNotice() {
  notice.textContent = "";
  notice.hidden = true;
  delete notice.dataset.type;
}

function setMode(nextMode) {
  mode = nextMode;
  const isSignup = mode === "signup";

  for (const button of modeSwitch.querySelectorAll("[data-mode]")) {
    const isActive = button.dataset.mode === mode;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  }

  signupFields.hidden = !isSignup;
  fullNameInput.required = isSignup;
  collegeNameInput.required = isSignup;
  passwordInput.minLength = isSignup ? 8 : 1;
  passwordInput.autocomplete = isSignup ? "new-password" : "current-password";
  passwordHint.hidden = !isSignup;
  forgotPasswordLink.hidden = isSignup;
  submitLabel.textContent = isSignup ? "Create account" : "Log in";
  formTitle.textContent = isSignup ? "Your story starts here." : "Good to have you back.";
  formSubtitle.textContent = isSignup
    ? "Create an account to join the community."
    : "Sign in to pick up where you left off.";
  clearNotice();
}

function setBusy(isBusy, label = submitLabel.textContent) {
  submitButton.disabled = isBusy;
  submitButton.setAttribute("aria-busy", String(isBusy));
  submitLabel.textContent = label;
  buttonArrow.hidden = isBusy;
  spinner.hidden = !isBusy;
}

async function parseResponse(response) {
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("The server returned an unreadable response. Please try again.");
  }

  if (!response.ok || !result.success) {
    const validationMessage = result.errors
      ?.map((item) => item.message)
      .filter(Boolean)
      .join(" ");
    throw new Error(validationMessage || result.message || "The request could not be completed.");
  }

  return result;
}

async function requestJson(path, { method = "POST", body, accessToken } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const response = await fetch(path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });

  return parseResponse(response);
}

function applySession(sessionData) {
  session = {
    accessToken: sessionData.accessToken,
    refreshToken: sessionData.refreshToken,
    expiresAt: sessionData.expiresAt
  };
}

async function refreshSession() {
  if (!session?.refreshToken) {
    throw new Error("Your session expired. Please log in again.");
  }

  const result = await requestJson("/api/auth/refresh", {
    body: { refreshToken: session.refreshToken }
  });
  applySession(result.data.session);
}

async function requestWithSession(path, options = {}) {
  if (
    session?.expiresAt &&
    session.expiresAt * 1000 < Date.now() + 30000
  ) {
    await refreshSession();
  }

  let result;
  try {
    result = await requestJson(path, {
      ...options,
      accessToken: session?.accessToken
    });
  } catch (error) {
    if (!session?.refreshToken || !/unauthorized|access token|expired/i.test(error.message)) {
      throw error;
    }

    await refreshSession();
    result = await requestJson(path, {
      ...options,
      accessToken: session.accessToken
    });
  }

  return result;
}

function setMainView() {
  emailActionPanel.hidden = true;
  resetPanel.hidden = true;
  authForm.hidden = false;
  modeSwitch.hidden = false;
  oauthOptions.hidden = false;
  authActions.hidden = false;
  formFooter.hidden = false;
  signedInState.hidden = true;
  profilePanel.hidden = true;
}

function openEmailAction(action) {
  emailAction = action;
  setMainView();
  authForm.hidden = true;
  modeSwitch.hidden = true;
  oauthOptions.hidden = true;
  authActions.hidden = true;
  emailActionPanel.hidden = false;
  formTitle.textContent = action === "forgot-password"
    ? "Let's get you back in."
    : "Verify your email.";
  formSubtitle.textContent = action === "forgot-password"
    ? "We'll send you a secure password reset link."
    : "Request another confirmation link for your account.";
  emailActionTitle.textContent = action === "forgot-password"
    ? "Reset your password"
    : "Resend verification";
  emailActionDescription.textContent = action === "forgot-password"
    ? "If an account exists for this address, a reset link will be sent."
    : "If this account still needs verification, we'll send a new confirmation email.";
  emailActionSubmitLabel.textContent = action === "forgot-password"
    ? "Send reset link"
    : "Resend email";
  actionEmailInput.value = emailInput.value;
  clearNotice();

  for (const button of emailActionPanel.querySelectorAll("[data-email-action]")) {
    const isActive = button.dataset.emailAction === action;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  }
}

function openResetView(credentials) {
  recoveryCredentials = credentials;
  setMainView();
  authForm.hidden = true;
  modeSwitch.hidden = true;
  oauthOptions.hidden = true;
  authActions.hidden = true;
  emailActionPanel.hidden = true;
  resetPanel.hidden = false;
  formFooter.hidden = true;
  formTitle.textContent = "Choose a new password.";
  formSubtitle.textContent = "Set a new password for your account.";
  clearNotice();
}

function showSignedIn(user, profileCompletionRequired = false, profile = null) {
  setMainView();
  authForm.hidden = true;
  modeSwitch.hidden = true;
  oauthOptions.hidden = true;
  authActions.hidden = true;
  signedInState.hidden = false;
  profilePanel.hidden = !profileCompletionRequired;
  formFooter.hidden = true;
  formTitle.textContent = "Welcome.";
  formSubtitle.textContent = "You are signed in to your account.";
  signedInEmail.textContent = user.email || "";
  signedInMessage.textContent = profileCompletionRequired
    ? "Complete your participant profile to continue."
    : "Your account is active and ready to use.";
  profileFullNameInput.value = profile?.full_name || "";
  profileCollegeNameInput.value = profile?.college_name || "";
  profilePhoneInput.value = profile?.phone || "";
}

function restoreLoginView(message, type = "success") {
  session = null;
  recoveryCredentials = null;
  resetForm.reset();
  emailActionForm.reset();
  authForm.reset();
  setMainView();
  setMode("login");
  formTitle.textContent = "Good to have you back.";
  formSubtitle.textContent = "Sign in to pick up where you left off.";
  if (message) {
    showNotice(message, type);
  }
}

function clearRedirectFragment() {
  window.history.replaceState(null, "", window.location.pathname);
}

async function handleAuthRedirect() {
  const hash = new URLSearchParams(window.location.hash.slice(1));
  const query = new URLSearchParams(window.location.search);
  const authError = hash.get("error_description") || query.get("error_description");
  const errorCode = hash.get("error") || query.get("error");
  const type = hash.get("type") || query.get("type");
  const accessToken = hash.get("access_token");
  const refreshToken = hash.get("refresh_token");
  const tokenHash = query.get("token_hash") || hash.get("token_hash");

  if (window.location.hash || window.location.search) {
    clearRedirectFragment();
  }

  if (authError || errorCode) {
    restoreLoginView(authError || "Authentication was not completed. Please try again.", "error");
    return;
  }

  if (type === "recovery" || tokenHash) {
    if (tokenHash) {
      openResetView({ tokenHash });
    } else if (accessToken && refreshToken) {
      openResetView({ accessToken, refreshToken });
    } else {
      restoreLoginView("This password reset link is incomplete or expired. Request a new one.", "error");
    }
    return;
  }

  if (type === "signup" || type === "email") {
    restoreLoginView("Email verified. You can now log in.", "success");
    return;
  }

  if (accessToken && refreshToken) {
    try {
      const result = await requestJson("/api/auth/oauth/session", {
        body: { accessToken }
      });
      applySession({
        accessToken,
        refreshToken,
        expiresAt: Number(hash.get("expires_at")) ||
          Math.floor(Date.now() / 1000) + Number(hash.get("expires_in") || 3600)
      });
      showSignedIn(
        result.data.user,
        result.data.profileCompletionRequired,
        result.data.profile
      );
    } catch (error) {
      restoreLoginView(error.message || "Social sign-in could not be verified.", "error");
    }
  }
}

for (const button of modeSwitch.querySelectorAll("[data-mode]")) {
  button.addEventListener("click", () => setMode(button.dataset.mode));
}

for (const button of emailActionPanel.querySelectorAll("[data-email-action]")) {
  button.addEventListener("click", () => openEmailAction(button.dataset.emailAction));
}

for (const button of document.querySelectorAll("[data-provider]")) {
  button.addEventListener("click", async () => {
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    clearNotice();

    try {
      const result = await requestJson("/api/auth/oauth/url", {
        body: { provider: button.dataset.provider }
      });
      window.location.assign(result.data.url);
    } catch (error) {
      showNotice(error.message || "Unable to start social sign-in.");
      button.disabled = false;
      button.removeAttribute("aria-busy");
    }
  });
}

passwordToggle.addEventListener("click", () => {
  const isVisible = passwordInput.type === "text";
  passwordInput.type = isVisible ? "password" : "text";
  passwordToggle.textContent = isVisible ? "Show" : "Hide";
  passwordToggle.setAttribute("aria-label", isVisible ? "Show password" : "Hide password");
  passwordToggle.setAttribute("aria-pressed", String(!isVisible));
});

authForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearNotice();

  if (!authForm.reportValidity()) {
    return;
  }

  const formData = new FormData(authForm);
  const body = {
    email: String(formData.get("email")).trim(),
    password: String(formData.get("password"))
  };

  if (mode === "signup") {
    body.fullName = String(formData.get("fullName")).trim();
    body.collegeName = String(formData.get("collegeName")).trim();
  }

  setBusy(true, mode === "signup" ? "Creating account..." : "Signing in...");

  try {
    const result = await requestJson(`/api/auth/${mode === "signup" ? "register" : "login"}`, {
      body
    });

    if (mode === "signup") {
      setMode("login");
      emailInput.value = body.email;
      passwordInput.value = "";
      fullNameInput.value = "";
      collegeNameInput.value = "";
      showNotice(
        result.data.emailConfirmationRequired
          ? "Your account was created. Check your inbox and spam folder for the confirmation email. You can resend it below."
          : "Your account was created. You can now log in.",
        "success"
      );
      return;
    }

    const loginData = result.data;
    if (!loginData?.session?.accessToken || !loginData.session.refreshToken) {
      throw new Error("Login succeeded, but the server did not return a session.");
    }

    applySession(loginData.session);
    const currentUser = await requestWithSession("/api/auth/me", { method: "GET" });
    authForm.reset();
    showSignedIn(
      currentUser.data.user || loginData.user,
      loginData.profileCompletionRequired,
      loginData.profile
    );
  } catch (error) {
    showNotice(error.message || "Unable to connect to the server. Please try again.");
  } finally {
    setBusy(false, mode === "signup" ? "Create account" : "Log in");
  }
});

document.querySelector("#forgot-password-link").addEventListener("click", () => {
  openEmailAction("forgot-password");
});

document.querySelector("#resend-verification-link").addEventListener("click", () => {
  openEmailAction("resend-verification");
});

for (const button of document.querySelectorAll("#back-to-login, #reset-back-to-login")) {
  button.addEventListener("click", () => {
    restoreLoginView();
  });
}

emailActionForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearNotice();

  if (!emailActionForm.reportValidity()) {
    return;
  }

  const submitButton = document.querySelector("#email-action-submit");
  const label = emailActionSubmitLabel.textContent;
  submitButton.disabled = true;
  emailActionSubmitLabel.textContent = "Sending...";

  try {
    const path = emailAction === "forgot-password"
      ? "forgot-password"
      : "resend-verification";
    const result = await requestJson(`/api/auth/${path}`, {
      body: { email: actionEmailInput.value.trim() }
    });
    showNotice(result.message, "success");
  } catch (error) {
    showNotice(error.message || "The email request could not be completed.");
  } finally {
    submitButton.disabled = false;
    emailActionSubmitLabel.textContent = label;
  }
});

resetForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearNotice();

  if (!resetForm.reportValidity()) {
    return;
  }

  if (newPasswordInput.value !== confirmPasswordInput.value) {
    showNotice("The passwords do not match.");
    confirmPasswordInput.focus();
    return;
  }

  if (!recoveryCredentials) {
    showNotice("The recovery session is missing. Request a new password reset link.");
    return;
  }

  const submitButton = resetForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  const submitLabelElement = submitButton.querySelector("span");
  const previousLabel = submitLabelElement.textContent;
  submitLabelElement.textContent = "Updating...";

  try {
    await requestJson("/api/auth/reset-password", {
      body: {
        ...recoveryCredentials,
        newPassword: newPasswordInput.value
      }
    });
    window.history.replaceState(null, "", "/");
    restoreLoginView("Password updated. Log in with your new password.", "success");
  } catch (error) {
    showNotice(error.message || "Unable to reset the password. Request a new recovery email.");
  } finally {
    submitButton.disabled = false;
    submitLabelElement.textContent = previousLabel;
  }
});

profileForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearNotice();

  if (!profileForm.reportValidity()) {
    return;
  }

  const body = Object.fromEntries(new FormData(profileForm).entries());
  const submitButton = profileForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;

  try {
    await requestWithSession("/api/auth/profile", {
      method: "PUT",
      body
    });
    profilePanel.hidden = true;
    signedInMessage.textContent =
      "Your profile is saved. The phone number is on file but has not been OTP-verified.";
  } catch (error) {
    showNotice(error.message || "Unable to save your profile.");
  } finally {
    submitButton.disabled = false;
  }
});

logoutButton.addEventListener("click", async () => {
  if (!session?.accessToken) {
    return;
  }

  logoutButton.disabled = true;
  logoutButton.textContent = "Logging out...";

  try {
    await requestWithSession("/api/auth/logout");
    restoreLoginView("You have been logged out.", "success");
  } catch (error) {
    signedInMessage.textContent = error.message || "Unable to log out. Please try again.";
  } finally {
    logoutButton.disabled = false;
    logoutButton.textContent = "Log out";
  }
});

setMode("login");
handleAuthRedirect();
