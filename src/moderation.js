const hebrewDiacritics = /[\u0591-\u05C7]/g;
const invisibleCharacters = /[\u200B-\u200D\u2060\uFEFF]/g;

const profanityTerms = [
  "fuck", "fucking", "fucker", "shit", "bullshit", "bitch", "asshole", "bastard",
  "dumb", "stupid", "idiot", "moron", "loser", "ugly", "worthless", "retard",
  "זונה", "שרמוטה", "בן זונה", "בת זונה", "כוס אמק", "כוסאמא", "חרא", "מניאק",
  "טיפש", "טיפשה", "מטומטם", "מטומטמת", "סתום", "סתומה", "מכוער", "מכוערת",
  "אפס", "עלוב", "עלובה", "דפוק", "דפוקה", "מפגר", "מפגרת"
];

const hateSpeechPatterns = [
  /\b(?:i\s+)?hate\s+(?:all\s+)?(?:jews?|muslims?|arabs?|christians?|blacks?|whites?|gays?|lesbians?|trans(?:gender)?\s+people)\b/i,
  /\b(?:jews?|muslims?|arabs?|christians?|blacks?|whites?|gays?|lesbians?|trans(?:gender)?\s+people)\s+(?:are|should)\s+(?:disgusting|inferior|die|leave)\b/i,
  /(?:אני\s+)?שונא(?:ת)?\s+(?:את\s+)?(?:כל\s+)?(?:היהודים|הערבים|המוסלמים|הנוצרים|השחורים|הלבנים|ההומואים|הלסביות|הטרנסים)/i,
  /(?:כל\s+)?(?:היהודים|הערבים|המוסלמים|הנוצרים|השחורים|הלבנים|ההומואים|הלסביות|הטרנסים)\s+(?:מגעילים|נחותים|צריכים\s+למות|שילכו)/i,
  /מוות\s+ל(?:יהודים|ערבים|מוסלמים|נוצרים|הומואים)/i
];

const harassmentPatterns = [
  /\b(?:nobody|no one)\s+(?:likes|wants|cares about)\s+you\b/i,
  /\beveryone\s+hates\s+you\b/i,
  /\byou\s+(?:should|need to)\s+(?:die|disappear|kill yourself)\b/i,
  /\bgo\s+(?:away|die|kill yourself)\b/i,
  /\bi(?:'| a)?m\s+going\s+to\s+(?:hurt|find|beat|kill)\s+you\b/i,
  /אף\s+אחד\s+לא\s+(?:רוצה|אוהב|סובל)\s+אות(?:ך|ה)/i,
  /אין\s+לך\s+חברים/i,
  /כולם\s+שונאים\s+אות(?:ך|ה)/i,
  /(?:כדאי|עדיף)\s+ש(?:תמות|תיעלם|תעלמי)/i,
  /(?:אני\s+)?(?:אפגע|ארביץ|אמצא|אהרוג)\s+אות(?:ך|ה)/i,
  /לכי?\s+(?:מפה|למות)/i
];

const socialPlatforms = "instagram|insta|ig|tiktok|tik tok|snapchat|snap|telegram|whatsapp|wa|אינסטגרם|אינסטה|טיקטוק|טיק טוק|סנאפצ'אט|סנאפ|טלגרם|וואטסאפ|ווטסאפ";
const contactCues = "username|user name|handle|account|profile|dm|contact|message me|add me|follow me|שם משתמש|המשתמש שלי|חשבון|פרופיל|שלחו לי|תכתבו לי|דברו איתי|תוסיפו אותי|עקבו אחרי";

const detectors = [
  {
    code: "AGE_DISCLOSURE",
    publicMessage: "ההודעה נדחתה כי אסור לשתף גיל אישי בצ'אט האנונימי.",
    patterns: [
      /(?:אני\s+)?(?:בן|בת)\s+(?:גיל\s*)?\d{1,3}\b/i,
      /(?:הגיל\s+שלי|אני\s+בגיל)\s*(?::|הוא|זה)?\s*\d{1,3}\b/i,
      /\b(?:i\s*(?:am|'m)|im)\s+\d{1,3}(?:\s+years?\s+old)?\b/i,
      /\b(?:my\s+age\s+is|age\s*:)\s*\d{1,3}\b/i
    ]
  },
  {
    code: "EMAIL_ADDRESS",
    publicMessage: "ההודעה נדחתה כי אסור לשתף כתובת דוא\"ל בצ'אט.",
    patterns: [
      /\b[a-z0-9._%+-]+\s*(?:@|\[at\]|\(at\)|\sat\s)\s*[a-z0-9.-]+\s*(?:\.|\[dot\]|\(dot\)|\sdot\s)\s*[a-z]{2,}\b/i
    ]
  },
  {
    code: "PHONE_NUMBER",
    publicMessage: "ההודעה נדחתה כי אסור לשתף מספרי טלפון בצ'אט.",
    test(message) {
      const candidates = message.match(/(?:\+?\d[\d\s().-]{6,}\d)/g) || [];
      return candidates.some((candidate) => {
        const digits = candidate.replace(/\D/g, "");
        return digits.length >= 8 && digits.length <= 15;
      });
    }
  },
  {
    code: "SOCIAL_HANDLE",
    publicMessage: "ההודעה נדחתה כי אסור לשתף שמות משתמש או פרטי קשר של רשתות חברתיות.",
    patterns: [
      /@[a-z0-9_.]{2,}/i,
      /(?:t\.me|wa\.me|instagram\.com|tiktok\.com|snapchat\.com)\s*[\/.]/i,
      new RegExp(`(?:${socialPlatforms})\\s*(?::|=|-|שלי|שלי הוא|is|user|username|handle|@)\\s*[@a-z0-9_.-]{2,}`, "i"),
      new RegExp(`(?:${contactCues})\\s*(?::|=|-|הוא|is)?\\s*[@a-z0-9_.-]{3,}`, "i")
    ]
  },
  {
    code: "HOME_ADDRESS",
    publicMessage: "ההודעה נדחתה כי אסור לשתף כתובת מגורים או מיקום אישי בצ'אט.",
    patterns: [
      /(?:הכתובת\s+שלי|אני\s+גר(?:ה)?|בואו?\s+אליי|תגיעו?\s+אליי)\s+(?:ב|ברחוב|ברח')?\s*[א-תa-z][א-תa-z\s.'-]{1,30}\s+\d{1,4}/i,
      /(?:רחוב|רח'|שדרות|שד'|סמטת|דרך)\s+[א-תa-z][א-תa-z\s.'-]{1,30}\s+\d{1,4}/i,
      /(?:my\s+address\s+is|i\s+live\s+at|come\s+to\s+my\s+house)\s+\d{1,5}\s+[a-z][a-z\s.'-]{1,35}(?:street|st|road|rd|avenue|ave|lane|ln|drive|dr)?/i,
      /\b\d{1,5}\s+[a-z][a-z\s.'-]{1,30}\s+(?:street|st|road|rd|avenue|ave|lane|ln|drive|dr)\b/i
    ]
  },
  {
    code: "PERSONAL_CONTACT",
    publicMessage: "ההודעה נדחתה כי אסור לשתף פרטי קשר אישיים בצ'אט.",
    patterns: [
      /https?:\/\/|www\./i,
      /(?:מספר|טלפון|נייד|פלאפון|מייל|דוא"ל|אימייל|פרטי\s+קשר)\s+שלי\s*(?::|הוא|זה)?/i,
      /(?:my\s+phone|my\s+number|my\s+email|contact\s+me|reach\s+me)\s*(?::|is|at)?/i
    ]
  }
];

function normalizeText(message) {
  return String(message || "")
    .normalize("NFKC")
    .replace(hebrewDiacritics, "")
    .replace(invisibleCharacters, "")
    .toLowerCase();
}

function compactForEvasion(message) {
  return normalizeText(message)
    .replace(/0/g, "o")
    .replace(/1/g, "i")
    .replace(/3/g, "e")
    .replace(/4/g, "a")
    .replace(/5/g, "s")
    .replace(/7/g, "t")
    .replace(/[^a-zא-ת]/g, "");
}

function containsProfanity(message) {
  const normalized = normalizeText(message);
  const compact = compactForEvasion(message);
  return profanityTerms.some((term) => {
    const normalizedTerm = normalizeText(term);
    const compactTerm = compactForEvasion(term);
    if (normalizedTerm.includes(" ")) return normalized.includes(normalizedTerm);
    if (/^[a-z]+$/i.test(normalizedTerm)) {
      return new RegExp(`(?:^|[^a-z])${normalizedTerm}(?:$|[^a-z])`, "i").test(normalized) || compact.includes(compactTerm);
    }
    return normalized.includes(normalizedTerm) || compact.includes(compactTerm);
  });
}

function detectCategory(message) {
  for (const detector of detectors) {
    if (detector.test?.(message)) return detector;
    if (detector.patterns?.some((pattern) => pattern.test(message))) return detector;
  }
  if (hateSpeechPatterns.some((pattern) => pattern.test(message))) {
    return {
      code: "HATE_SPEECH",
      publicMessage: "ההודעה נדחתה כי דברי שנאה אינם מותרים בקהילה."
    };
  }
  if (harassmentPatterns.some((pattern) => pattern.test(message))) {
    return {
      code: "HARASSMENT",
      publicMessage: "ההודעה נדחתה כי היא כוללת הטרדה, איום או פגיעה באדם אחר."
    };
  }
  if (containsProfanity(message)) {
    return {
      code: "OFFENSIVE_LANGUAGE",
      publicMessage: "ההודעה נדחתה כי היא כוללת קללה, עלבון או שפה פוגענית."
    };
  }
  return null;
}

function moderateMessage(message, maxLength = 500) {
  const cleanedMessage = String(message || "").trim();
  if (cleanedMessage.length < 2) {
    return { allowed: false, code: "TOO_SHORT", publicMessage: "ההודעה קצרה מדי." };
  }
  if (cleanedMessage.length > maxLength) {
    return { allowed: false, code: "TOO_LONG", publicMessage: `אפשר לכתוב עד ${maxLength} תווים.` };
  }
  if (/(.)\1{7,}/u.test(cleanedMessage)) {
    return { allowed: false, code: "SPAM", publicMessage: "ההודעה נדחתה כי היא נראית כמו ספאם." };
  }

  const category = detectCategory(cleanedMessage);
  if (category) return { allowed: false, ...category };
  return { allowed: true };
}

module.exports = { moderateMessage, normalizeText };
