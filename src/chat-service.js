const { moderateMessage } = require("./moderation");

class ModerationError extends Error {
  constructor(result) {
    super(result.publicMessage);
    this.name = "ModerationError";
    this.code = result.code;
    this.publicMessage = result.publicMessage;
  }
}

async function saveChatMessage(database, user, message, maxLength = 500) {
  const cleanedMessage = String(message || "").trim();
  const moderation = moderateMessage(cleanedMessage, maxLength);

  if (!moderation.allowed) throw new ModerationError(moderation);

  const result = await database.query(
    `INSERT INTO chat_messages (user_id, anonymous_nickname, message)
     VALUES ($1, $2, $3)
     RETURNING id, anonymous_nickname, message, created_at`,
    [user.id, user.anonymous_nickname, cleanedMessage]
  );
  const row = result.rows[0];
  return {
    id: row.id,
    nickname: row.anonymous_nickname,
    message: row.message,
    createdAt: row.created_at
  };
}

module.exports = { ModerationError, saveChatMessage };
