const progressStorageKey = "notAloneCourageProgress";

function loadProgress() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(progressStorageKey));
    return saved && typeof saved.points === "number" && Array.isArray(saved.completed) ? saved : { points: 0, completed: [] };
  } catch (error) {
    return { points: 0, completed: [] };
  }
}

let courageProgress = loadProgress();

function saveProgress() {
  try {
    window.localStorage.setItem(progressStorageKey, JSON.stringify(courageProgress));
  } catch (error) {
    // Progress still works until the page closes when browser storage is unavailable.
  }
}

function renderProgress() {
  const points = document.querySelector("[data-courage-points]");
  if (points) points.textContent = String(courageProgress.points);
  const thresholds = { first: 10, heart: 30, leader: 70 };
  Object.entries(thresholds).forEach(([name, threshold]) => {
    document.querySelector(`[data-badge="${name}"]`)?.classList.toggle("is-unlocked", courageProgress.points >= threshold);
  });
}

window.CourageProgress = {
  award(actionKey, points) {
    if (courageProgress.completed.includes(actionKey)) return { awarded: false, points: courageProgress.points };
    courageProgress.completed.push(actionKey);
    courageProgress.points += points;
    saveProgress();
    renderProgress();
    return { awarded: true, points: courageProgress.points };
  },
  hasCompleted(actionKey) {
    return courageProgress.completed.includes(actionKey);
  },
  announce(message) {
    const note = document.querySelector("[data-progress-note]");
    if (note) note.textContent = message;
  }
};

renderProgress();
