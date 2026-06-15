const situationQuestion = document.querySelector("[data-situation-question]");
const situationOptions = document.querySelector("[data-situation-options]");
const situationFeedback = document.querySelector("[data-situation-feedback]");

async function loadDailySituation() {
  if (!situationQuestion || !situationOptions) return;
  try {
    const response = await fetch("/api/situations/daily");
    if (!response.ok) throw new Error("Situation API unavailable");
    const situation = await response.json();
    situationQuestion.textContent = situation.question;
    situationOptions.innerHTML = "";
    situation.options.forEach((option, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "situation-option";
      button.textContent = option;
      button.addEventListener("click", () => chooseSituationOption(situation, index, button));
      situationOptions.append(button);
    });
  } catch (error) {
    situationQuestion.textContent = "לא הצלחנו לטעון את השאלה היומית כרגע.";
  }
}

function chooseSituationOption(situation, index, selectedButton) {
  situationOptions.querySelectorAll("button").forEach((button) => {
    button.disabled = true;
    button.classList.toggle("is-selected", button === selectedButton);
  });
  situationFeedback.textContent = situation.feedback[index];
  const result = window.CourageProgress?.award(`situation:${situation.date}`, 3);
  if (result?.awarded) window.CourageProgress.announce("חשבתם על מצב חברתי וקיבלתם 3 נקודות אומץ.");
}

loadDailySituation();
