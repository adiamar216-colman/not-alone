const crypto = require("crypto");

const challenges = [
  "להגיד שלום למישהו חדש.",
  "לשאול מישהו איך עבר עליו היום ולהקשיב באמת.",
  "להזמין מישהו שנשאר בצד להצטרף.",
  "לשתף דעה אחת בכבוד בשיעור או בשיחה.",
  "להחמיא למישהו על משהו אמיתי ששמת לב אליו.",
  "לבקש עזרה קטנה במקום להישאר לבד עם הקושי.",
  "לשלוח הודעה לחבר שלא דיברת איתו זמן מה.",
  "לשבת היום ליד מישהו שלא יושבים לידו בדרך כלל.",
  "להגיד לא בצורה מכבדת למשהו שלא מתאים לך.",
  "להודות בטעות קטנה בלי להאשים את עצמך.",
  "להציע עזרה למישהו שנראה לחוץ.",
  "לפתוח שיחה עם שאלה פשוטה.",
  "להציג את עצמך בפני מישהו חדש.",
  "להגיד תודה למישהו שעזר לך לאחרונה.",
  "להגן בעדינות על מישהו שנאמר עליו משהו פוגע.",
  "להניח את הטלפון בצד לחמש דקות בזמן שיחה.",
  "לשאול אם אפשר להצטרף לקבוצה או לפעילות.",
  "לספר לאדם בטוח על משהו שמדאיג אותך.",
  "להסתכל בעיניים ולחייך בזמן שאומרים שלום.",
  "לתת למישהו אחר מקום לדבר בלי לקטוע.",
  "לשתף רעיון גם אם הוא עדיין לא מושלם.",
  "לבקש סליחה בכנות אם פגעת במישהו.",
  "לנסות שוב שיחה שלא הלכה כמו שרצית.",
  "לכתוב לעצמך דבר אמיץ אחד שעשית השבוע.",
  "לשאול חבר אם הוא רוצה ללמוד או לעבוד יחד.",
  "לומר משפט מעודד למישהו לפני מבחן או משימה.",
  "לספר בדיחה או סיפור קצר לקבוצה קטנה.",
  "לכבד דעה שונה ולשאול שאלה במקום להתווכח.",
  "ליזום תוכנית קטנה עם חבר לסוף השבוע.",
  "לשים לב למישהו שקט ולתת לו מקום בשיחה.",
  "לבקש להצטרף למשחק או לשולחן בהפסקה.",
  "לומר בקול משהו שאת/ה גאה בו.",
  "להציע פשרה כשיש אי הסכמה.",
  "לברך מישהו ליום הולדת גם אם אינכם קרובים.",
  "לסיים את היום בהודעת תודה לאדם אחד."
];

function dateInIsrael() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jerusalem",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function indexForDate(date) {
  const hash = crypto.createHash("sha256").update(`not-alone:${date}`).digest();
  return hash.readUInt32BE(0) % challenges.length;
}

async function getDailyChallenge(pool) {
  const date = dateInIsrael();
  const index = indexForDate(date);
  const fallback = { date, index, challenge: challenges[index], total: challenges.length };
  if (!pool) return fallback;

  await pool.query(
    `INSERT INTO daily_challenges (challenge_date, challenge_index, challenge_text)
     VALUES ($1, $2, $3)
     ON CONFLICT (challenge_date) DO NOTHING`,
    [date, index, challenges[index]]
  );
  const result = await pool.query(
    "SELECT challenge_date, challenge_index, challenge_text FROM daily_challenges WHERE challenge_date = $1",
    [date]
  );
  const row = result.rows[0];
  return {
    date: row.challenge_date.toISOString ? row.challenge_date.toISOString().slice(0, 10) : String(row.challenge_date),
    index: row.challenge_index,
    challenge: row.challenge_text,
    total: challenges.length
  };
}

module.exports = { challenges, getDailyChallenge };
