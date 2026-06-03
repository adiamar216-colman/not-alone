const menuToggle = document.querySelector(".menu-toggle");
const navLinks = document.querySelector(".nav-links");
const navItems = document.querySelectorAll(".nav-links a");
const feedbackForm = document.querySelector(".feedback-form");
const formNote = document.querySelector(".form-note");
const feelingForm = document.querySelector(".feeling-form");
const feelingMessage = document.querySelector("#feeling-message");
const feelingsList = document.querySelector(".feelings-list");
const shareNote = document.querySelector(".share-note");
const clearFeelingsButton = document.querySelector("[data-clear-feelings]");

// Mobile navigation: keep aria-expanded in sync for screen readers.
function setMenuOpen(isOpen) {
  menuToggle.classList.toggle("is-open", isOpen);
  navLinks.classList.toggle("is-open", isOpen);
  document.body.classList.toggle("menu-open", isOpen);
  menuToggle.setAttribute("aria-expanded", String(isOpen));
}

menuToggle.addEventListener("click", () => {
  const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
  setMenuOpen(!isOpen);
});

navItems.forEach((item) => {
  item.addEventListener("click", () => setMenuOpen(false));
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    setMenuOpen(false);
  }
});

// The form is a static UI demo, so it confirms locally without sending data.
feedbackForm.addEventListener("submit", (event) => {
  event.preventDefault();
  formNote.textContent = "תודה! זו הדגמה בלבד, ולכן ההודעה לא נשלחה לשרת.";
  feedbackForm.reset();
});

const feelingStorageKey = "socialCourageFeelings";
const feelingsApiPath = "/api/feelings";
let memoryFeelings = null;
let useDatabaseFeelings = false;
const defaultFeelings = [
  "היום היה לי קשה להתחיל שיחה, אבל עצם זה ששמתי לב לזה הוא צעד.",
  "אני מפחד/ת מדחייה, ועדיין רוצה לנסות להגיד שלום למישהו חדש.",
  "לפעמים אני שקט/ה, וזה לא אומר שאין לי מה להגיד."
];
const blockedWords = [
  "stupid",
  "idiot",
  "hate",
  "kill",
  "טיפש",
  "מטומטם",
  "שונא",
  "להרוג",
  "קללה"
];

function canUseLocalStorage() {
  try {
    return typeof window.localStorage !== "undefined";
  } catch (error) {
    return false;
  }
}

function getStoredFeelings() {
  if (canUseLocalStorage()) {
    const savedFeelings = window.localStorage.getItem(feelingStorageKey);
    return savedFeelings ? JSON.parse(savedFeelings) : defaultFeelings;
  }

  if (!memoryFeelings) {
    memoryFeelings = [...defaultFeelings];
  }

  return memoryFeelings;
}

function saveFeelings(feelings) {
  if (canUseLocalStorage()) {
    window.localStorage.setItem(feelingStorageKey, JSON.stringify(feelings));
    return;
  }

  memoryFeelings = feelings;
}

function containsBlockedWord(text) {
  const normalizedText = text.toLowerCase();
  return blockedWords.some((word) => normalizedText.includes(word.toLowerCase()));
}

function normalizeFeeling(feeling) {
  return typeof feeling === "string" ? { message: feeling } : feeling;
}

async function loadFeelings() {
  try {
    const response = await fetch(feelingsApiPath);
    if (!response.ok) throw new Error("Feelings API is unavailable.");

    const data = await response.json();
    useDatabaseFeelings = true;
    return data.feelings.length > 0 ? data.feelings : defaultFeelings.map(normalizeFeeling);
  } catch (error) {
    useDatabaseFeelings = false;
    return getStoredFeelings().map(normalizeFeeling);
  }
}

async function saveFeeling(message) {
  if (useDatabaseFeelings) {
    const response = await fetch(feelingsApiPath, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ message })
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.error || "Could not save feeling.");
    }

    return;
  }

  const updatedFeelings = [message, ...getStoredFeelings()].slice(0, 8);
  saveFeelings(updatedFeelings);
}

async function renderFeelings() {
  if (!feelingsList) return;

  const feelings = await loadFeelings();
  feelingsList.innerHTML = "";

  if (feelings.length === 0) {
    feelingsList.innerHTML = '<p class="empty-wall">עדיין אין שיתופים. אפשר להיות הראשונים.</p>';
    return;
  }

  feelings.forEach((feeling) => {
    const normalizedFeeling = normalizeFeeling(feeling);
    const post = document.createElement("article");
    post.className = "feeling-post";

    const text = document.createElement("p");
    text.textContent = normalizedFeeling.message;

    const label = document.createElement("span");
    label.textContent = "שיתוף אנונימי";

    post.append(text, label);
    feelingsList.append(post);
  });
}

if (feelingForm) {
  renderFeelings();

  feelingForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const message = feelingMessage.value.trim();
    shareNote.classList.remove("is-error");

    if (message.length < 4) {
      shareNote.textContent = "כתבו לפחות כמה מילים כדי לשתף.";
      shareNote.classList.add("is-error");
      return;
    }

    if (containsBlockedWord(message)) {
      shareNote.textContent = "ההודעה נחסמה כי נמצאה בה מילה פוגענית או מסוכנת.";
      shareNote.classList.add("is-error");
      return;
    }

    try {
      await saveFeeling(message);
      await renderFeelings();
      feelingForm.reset();
      shareNote.textContent = useDatabaseFeelings
        ? "השיתוף נוסף לקיר האנונימי."
        : "השיתוף נוסף לקיר המקומי בדפדפן הזה.";
    } catch (error) {
      shareNote.textContent = "לא הצלחנו לשמור כרגע. נסו שוב עוד רגע.";
      shareNote.classList.add("is-error");
    }
  });
}

if (clearFeelingsButton) {
  clearFeelingsButton.addEventListener("click", () => {
    if (useDatabaseFeelings) {
      shareNote.classList.remove("is-error");
      shareNote.textContent = "במצב מחובר למסד נתונים, הניקוי המקומי לא מוחק שיתופים מהשרת.";
      return;
    }

    saveFeelings([]);
    renderFeelings();
    shareNote.classList.remove("is-error");
    shareNote.textContent = "קיר ההדגמה נוקה בדפדפן הזה.";
  });
}



