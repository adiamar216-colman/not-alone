const blockedTerms = [
  "stupid", "idiot", "moron", "loser", "hate", "kill", "die", "ugly",
  "טיפש", "מטומטם", "סתום", "מכוער", "אפס", "שונא", "להרוג", "תמות", "קללה"
];

const harassmentPatterns = [
  /אף אחד לא רוצה אותך/i,
  /אין לך חברים/i,
  /כולם שונאים אותך/i,
  /nobody wants you/i,
  /everyone hates you/i,
  /go away forever/i
];

const personalInfoPatterns = [
  { regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i, code: "PERSONAL_INFO" },
  { regex: /(?:\+?972[-\s]?)?0?5\d[-\s]?\d{3}[-\s]?\d{4}/, code: "PERSONAL_INFO" },
  { regex: /https?:\/\/|www\./i, code: "PERSONAL_INFO" },
  { regex: /@[a-z0-9_.]{3,}/i, code: "PERSONAL_INFO" },
  { regex: /(?:האינסטגרם|האינסטה|הסנאפ|הטלפון|הכתובת)\s+שלי/i, code: "PERSONAL_INFO" }
];

function moderateMessage(message, maxLength = 500) {
  if (message.length < 2) {
    return { allowed: false, code: "TOO_SHORT", publicMessage: "ההודעה קצרה מדי." };
  }
  if (message.length > maxLength) {
    return { allowed: false, code: "TOO_LONG", publicMessage: `אפשר לכתוב עד ${maxLength} תווים.` };
  }

  const normalized = message.toLowerCase().replace(/[.!?,;:'"()\[\]{}_-]/g, " ");
  if (blockedTerms.some((term) => normalized.includes(term.toLowerCase()))) {
    return { allowed: false, code: "OFFENSIVE_LANGUAGE", publicMessage: "ההודעה נחסמה כדי לשמור על שיחה מכבדת." };
  }
  if (harassmentPatterns.some((pattern) => pattern.test(message))) {
    return { allowed: false, code: "HARASSMENT", publicMessage: "ההודעה עלולה לפגוע במישהו ולכן לא פורסמה." };
  }
  const personalInfo = personalInfoPatterns.find((item) => item.regex.test(message));
  if (personalInfo) {
    return { allowed: false, code: personalInfo.code, publicMessage: "אין לשתף פרטים אישיים בצ'אט האנונימי." };
  }
  if (/(.)\1{7,}/u.test(message)) {
    return { allowed: false, code: "SPAM", publicMessage: "ההודעה נראית כמו ספאם." };
  }

  return { allowed: true };
}

module.exports = { moderateMessage };
