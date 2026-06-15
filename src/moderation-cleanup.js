const { moderateMessage } = require("./moderation");

async function deleteUnsafeStoredMessages(database) {
  const result = await database.query(
    "SELECT id, message FROM chat_messages WHERE status = 'visible'"
  );
  const unsafeIds = result.rows
    .filter((row) => !moderateMessage(row.message).allowed)
    .map((row) => row.id);

  if (unsafeIds.length === 0) return 0;

  const deleteResult = await database.query(
    "DELETE FROM chat_messages WHERE id = ANY($1::bigint[])",
    [unsafeIds]
  );
  return deleteResult.rowCount;
}

module.exports = { deleteUnsafeStoredMessages };
