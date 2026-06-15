const { moderateMessage } = require("./moderation");

const allowedCategories = new Set(["encouragement", "compliment", "brave_moment"]);

class CourageWallError extends Error {
  constructor(code, publicMessage) {
    super(publicMessage);
    this.name = "CourageWallError";
    this.code = code;
    this.publicMessage = publicMessage;
  }
}

async function saveCouragePost(database, category, message) {
  const cleanedCategory = String(category || "").trim();
  const cleanedMessage = String(message || "").trim();

  if (!allowedCategories.has(cleanedCategory)) {
    throw new CourageWallError("INVALID_CATEGORY", "בחרו סוג שיתוף תקין.");
  }

  const moderation = moderateMessage(cleanedMessage, 240);
  if (!moderation.allowed) {
    throw new CourageWallError(moderation.code, moderation.publicMessage);
  }

  const result = await database.query(
    `INSERT INTO courage_wall_posts (category, message, status)
     VALUES ($1, $2, 'approved')
     RETURNING id, category, message, created_at`,
    [cleanedCategory, cleanedMessage]
  );
  return result.rows[0];
}

module.exports = { CourageWallError, saveCouragePost };
