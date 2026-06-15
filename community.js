const registerForm = document.querySelector("[data-register-form]");
const loginForm = document.querySelector("[data-login-form]");
const authForms = document.querySelector("[data-auth-forms]");
const signedInPanel = document.querySelector("[data-signed-in]");
const userNickname = document.querySelector("[data-user-nickname]");
const authStatus = document.querySelector("[data-auth-status]");
const logoutButton = document.querySelector("[data-logout]");
const guidelinesPanel = document.querySelector("[data-guidelines]");
const guidelinesCheckbox = document.querySelector("[data-guidelines-checkbox]");
const acceptGuidelinesButton = document.querySelector("[data-accept-guidelines]");
const chatPanel = document.querySelector("[data-chat]");
const chatMessages = document.querySelector("[data-chat-messages]");
const chatForm = document.querySelector("[data-chat-form]");
const chatStatus = document.querySelector("[data-chat-status]");

let currentUser = null;
let chatPollTimer = null;

async function apiRequest(url, options = {}) {
  const response = await fetch(url, {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });
  const data = response.status === 204 ? {} : await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || "הפעולה נכשלה.");
    error.status = response.status;
    error.code = data.code;
    throw error;
  }
  return data;
}

function setAuthStatus(message, isError = false) {
  authStatus.textContent = message;
  authStatus.classList.toggle("is-error", isError);
}

function setChatStatus(message, isError = false) {
  chatStatus.textContent = message;
  chatStatus.classList.toggle("is-error", isError);
}

function stopChatPolling() {
  if (chatPollTimer) window.clearInterval(chatPollTimer);
  chatPollTimer = null;
}

function updateCommunityView() {
  const loggedIn = Boolean(currentUser);
  authForms.hidden = loggedIn;
  signedInPanel.hidden = !loggedIn;
  guidelinesPanel.hidden = !loggedIn || currentUser.guidelinesAccepted;
  chatPanel.hidden = !loggedIn || !currentUser.guidelinesAccepted;

  if (loggedIn) {
    userNickname.textContent = currentUser.anonymousNickname;
  }

  if (loggedIn && currentUser.guidelinesAccepted) {
    loadChatMessages();
    stopChatPolling();
    chatPollTimer = window.setInterval(loadChatMessages, 4000);
  } else {
    stopChatPolling();
  }
}

function authPayload(form) {
  const formData = new FormData(form);
  return {
    email: String(formData.get("email") || "").trim(),
    password: String(formData.get("password") || "")
  };
}

async function submitAuth(form, endpoint) {
  setAuthStatus("מתחברים...");
  try {
    const data = await apiRequest(endpoint, {
      method: "POST",
      body: JSON.stringify(authPayload(form))
    });
    currentUser = data.user;
    form.reset();
    setAuthStatus("התחברתם בהצלחה. הכינוי האנונימי שלכם מוכן.");
    updateCommunityView();
  } catch (error) {
    const messages = {
      400: "בדקו שכתובת הדוא\"ל תקינה ושהסיסמה כוללת לפחות 8 תווים.",
      401: "כתובת הדוא\"ל או הסיסמה אינם נכונים.",
      409: "כבר קיים חשבון עם כתובת הדוא\"ל הזו.",
      503: "מסד הנתונים עדיין לא מחובר לשירות."
    };
    setAuthStatus(messages[error.status] || "לא הצלחנו להשלים את הפעולה כרגע.", true);
  }
}

registerForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  submitAuth(registerForm, "/api/auth/register");
});

loginForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  submitAuth(loginForm, "/api/auth/login");
});

logoutButton?.addEventListener("click", async () => {
  await apiRequest("/api/auth/logout", { method: "POST" }).catch(() => {});
  currentUser = null;
  setAuthStatus("יצאתם מהחשבון.");
  updateCommunityView();
});

guidelinesCheckbox?.addEventListener("change", () => {
  acceptGuidelinesButton.disabled = !guidelinesCheckbox.checked;
});

acceptGuidelinesButton?.addEventListener("click", async () => {
  try {
    const data = await apiRequest("/api/auth/accept-guidelines", { method: "POST" });
    currentUser = data.user;
    updateCommunityView();
  } catch (error) {
    setAuthStatus("לא הצלחנו לשמור את האישור. נסו שוב.", true);
  }
});

function formatMessageTime(value) {
  return new Date(value).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" });
}

function renderChatMessages(messages) {
  chatMessages.innerHTML = "";
  if (messages.length === 0) {
    chatMessages.innerHTML = '<p class="empty-wall">עדיין אין הודעות. אפשר להתחיל בשיתוף תומך.</p>';
    return;
  }

  messages.forEach((item) => {
    const article = document.createElement("article");
    article.className = "chat-message";

    const meta = document.createElement("div");
    meta.className = "chat-message-meta";
    const nickname = document.createElement("strong");
    nickname.textContent = item.nickname;
    const time = document.createElement("time");
    time.dateTime = item.createdAt;
    time.textContent = formatMessageTime(item.createdAt);
    meta.append(nickname, time);

    const text = document.createElement("p");
    text.textContent = item.message;

    const reportButton = document.createElement("button");
    reportButton.type = "button";
    reportButton.className = "report-button";
    reportButton.textContent = "דיווח";
    reportButton.setAttribute("aria-label", `דיווח על הודעה של ${item.nickname}`);
    reportButton.addEventListener("click", () => reportMessage(item.id, reportButton));

    article.append(meta, text, reportButton);
    chatMessages.append(article);
  });
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

async function loadChatMessages() {
  if (!currentUser?.guidelinesAccepted) return;
  try {
    const data = await apiRequest("/api/chat/messages");
    renderChatMessages(data.messages);
  } catch (error) {
    if (error.status === 401) {
      currentUser = null;
      updateCommunityView();
    }
  }
}

chatForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const textarea = chatForm.elements.message;
  const message = textarea.value.trim();
  if (!message) return;

  setChatStatus("שולחים...");
  try {
    await apiRequest("/api/chat/messages", {
      method: "POST",
      body: JSON.stringify({ message })
    });
    textarea.value = "";
    setChatStatus("ההודעה פורסמה בכינוי האנונימי שלכם.");
    await loadChatMessages();
  } catch (error) {
    const moderationMessages = {
      AGE_DISCLOSURE: "ההודעה נדחתה כי אסור לשתף גיל אישי בצ'אט האנונימי.",
      PHONE_NUMBER: "ההודעה נדחתה כי אסור לשתף מספרי טלפון בצ'אט.",
      EMAIL_ADDRESS: "ההודעה נדחתה כי אסור לשתף כתובות דוא\"ל בצ'אט.",
      SOCIAL_HANDLE: "ההודעה נדחתה כי אסור לשתף שמות משתמש או פרטי רשתות חברתיות.",
      HOME_ADDRESS: "ההודעה נדחתה כי אסור לשתף כתובת מגורים או מיקום אישי.",
      PERSONAL_CONTACT: "ההודעה נדחתה כי אסור לשתף פרטי קשר אישיים.",
      OFFENSIVE_LANGUAGE: "ההודעה נחסמה כדי לשמור על שיחה מכבדת.",
      HATE_SPEECH: "ההודעה נדחתה כי דברי שנאה אינם מותרים בקהילה.",
      HARASSMENT: "ההודעה עלולה לפגוע במישהו ולכן לא פורסמה.",
      SPAM: "ההודעה נראית כמו ספאם ולכן לא פורסמה."
    };
    setChatStatus(moderationMessages[error.code] || "לא הצלחנו לפרסם את ההודעה.", true);
  }
});

async function reportMessage(messageId, button) {
  button.disabled = true;
  try {
    const data = await apiRequest(`/api/chat/messages/${messageId}/report`, {
      method: "POST",
      body: JSON.stringify({ reason: "תוכן פוגעני או לא מתאים" })
    });
    button.textContent = data.hidden ? "הוסתר לבדיקה" : "דווח";
    if (data.hidden) await loadChatMessages();
  } catch (error) {
    button.disabled = false;
    setChatStatus("לא הצלחנו לשלוח את הדיווח.", true);
  }
}

async function restoreSession() {
  try {
    const data = await apiRequest("/api/auth/me");
    currentUser = data.user;
  } catch (error) {
    currentUser = null;
  }
  updateCommunityView();
}

restoreSession();
