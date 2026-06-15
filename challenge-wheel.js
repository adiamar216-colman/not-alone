const challengeWheel = document.querySelector("[data-challenge-wheel]");
const challengeResult = document.querySelector("[data-challenge-result]");
const challengeDate = document.querySelector("[data-challenge-date]");

let dailyChallenge = null;
let wheelRotation = 0;

async function loadDailyChallenge() {
  if (!challengeWheel) return;

  try {
    const response = await fetch("/api/challenges/daily");
    if (!response.ok) throw new Error("Challenge API unavailable");
    dailyChallenge = await response.json();
    challengeDate.textContent = `האתגר של ${new Date(`${dailyChallenge.date}T12:00:00`).toLocaleDateString("he-IL")}`;
  } catch (error) {
    challengeDate.textContent = "לא הצלחנו לטעון את האתגר. נסו לרענן את הדף.";
    challengeWheel.disabled = true;
  }
}

challengeWheel?.addEventListener("click", () => {
  if (!dailyChallenge || challengeWheel.classList.contains("is-spinning")) return;

  challengeWheel.classList.add("is-spinning");
  challengeWheel.disabled = true;
  challengeResult.textContent = "הגלגל מסתובב...";

  const sliceAngle = 360 / dailyChallenge.total;
  const targetAngle = 360 - (dailyChallenge.index * sliceAngle + sliceAngle / 2);
  const currentAngle = ((wheelRotation % 360) + 360) % 360;
  const targetDelta = (targetAngle - currentAngle + 360) % 360;
  wheelRotation += 1440 + targetDelta;
  challengeWheel.style.setProperty("--wheel-rotation", `${wheelRotation}deg`);

  window.setTimeout(() => {
    challengeWheel.classList.remove("is-spinning");
    challengeWheel.disabled = false;
    challengeResult.textContent = dailyChallenge.challenge;
  }, 2200);
});

loadDailyChallenge();
