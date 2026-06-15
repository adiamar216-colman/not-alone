const test = require("node:test");
const assert = require("node:assert/strict");
const { challenges, getDailyChallenge } = require("../src/challenges");
const { moderateMessage } = require("../src/moderation");
const { ModerationError, saveChatMessage } = require("../src/chat-service");
const { deleteUnsafeStoredMessages } = require("../src/moderation-cleanup");
const { CourageWallError, saveCouragePost } = require("../src/courage-wall-service");
const { situations, getDailySituation } = require("../src/situations");
const { hashPassword, verifyPassword } = require("../src/auth");

test("daily challenge list contains at least 30 challenges", () => {
  assert.ok(challenges.length >= 30);
});

test("daily challenge is stable for the same day", async () => {
  const first = await getDailyChallenge(null);
  const second = await getDailyChallenge(null);
  assert.equal(first.date, second.date);
  assert.equal(first.index, second.index);
  assert.equal(first.challenge, second.challenge);
});

test("daily social situation is stable and has useful choices", () => {
  const first = getDailySituation();
  const second = getDailySituation();
  assert.ok(situations.length >= 7);
  assert.equal(first.date, second.date);
  assert.equal(first.id, second.id);
  assert.equal(first.options.length, 3);
  assert.equal(first.feedback.length, 3);
});

test("moderation blocks phone numbers in common formats", () => {
  assert.equal(moderateMessage("המספר שלי 050-123-4567").code, "PHONE_NUMBER");
  assert.equal(moderateMessage("call me +972 50 123 4567").code, "PHONE_NUMBER");
  assert.equal(moderateMessage("WhatsApp: 0501234567").code, "PHONE_NUMBER");
});

test("moderation blocks age disclosure in Hebrew and English", () => {
  assert.equal(moderateMessage("אני בת 12").code, "AGE_DISCLOSURE");
  assert.equal(moderateMessage("אני בן 15").code, "AGE_DISCLOSURE");
  assert.equal(moderateMessage("I'm 14 years old").code, "AGE_DISCLOSURE");
  assert.equal(moderateMessage("my age is 16").code, "AGE_DISCLOSURE");
});

test("moderation blocks email addresses and obfuscated email addresses", () => {
  assert.equal(moderateMessage("email me at teen@example.com").code, "EMAIL_ADDRESS");
  assert.equal(moderateMessage("teen [at] example [dot] com").code, "EMAIL_ADDRESS");
});

test("moderation blocks social network handles and contact links", () => {
  assert.equal(moderateMessage("Instagram: my_private_user").code, "SOCIAL_HANDLE");
  assert.equal(moderateMessage("הטיקטוק שלי @teen.user").code, "SOCIAL_HANDLE");
  assert.equal(moderateMessage("add me on Snapchat: teen_snap").code, "SOCIAL_HANDLE");
  assert.equal(moderateMessage("Telegram username: private_user").code, "SOCIAL_HANDLE");
  assert.equal(moderateMessage("WhatsApp username: private_user").code, "SOCIAL_HANDLE");
  assert.equal(moderateMessage("t.me/private_user").code, "SOCIAL_HANDLE");
});

test("moderation blocks home addresses and personal contact information", () => {
  assert.equal(moderateMessage("אני גר ברחוב הרצל 12").code, "HOME_ADDRESS");
  assert.equal(moderateMessage("my address is 15 King Street").code, "HOME_ADDRESS");
  assert.equal(moderateMessage("contact me, my phone is private").code, "PERSONAL_CONTACT");
  assert.equal(moderateMessage("www.example.com/profile").code, "PERSONAL_CONTACT");
});

test("moderation blocks profanity, insults, hate speech and harassment", () => {
  assert.equal(moderateMessage("אתה טיפש").code, "OFFENSIVE_LANGUAGE");
  assert.equal(moderateMessage("you are an idiot").code, "OFFENSIVE_LANGUAGE");
  assert.equal(moderateMessage("i.d.i.o.t").code, "OFFENSIVE_LANGUAGE");
  assert.equal(moderateMessage("אני שונא את כל היהודים").code, "HATE_SPEECH");
  assert.equal(moderateMessage("everyone hates you").code, "HARASSMENT");
});

test("moderation allows ordinary supportive conversation", () => {
  assert.equal(moderateMessage("היום היה קשה, תודה שהקשבת").allowed, true);
  assert.equal(moderateMessage("I felt nervous, but I tried talking to someone").allowed, true);
});

test("rejected chat messages never call the database", async () => {
  let queryCount = 0;
  const fakeDatabase = {
    async query() {
      queryCount += 1;
      throw new Error("Database should not be called for rejected content");
    }
  };

  await assert.rejects(
    saveChatMessage(fakeDatabase, { id: 1, anonymous_nickname: "לב-אמיץ-123" }, "Instagram: private_user"),
    (error) => error instanceof ModerationError && error.code === "SOCIAL_HANDLE"
  );
  assert.equal(queryCount, 0);
});

test("allowed chat messages are saved once with parameterized values", async () => {
  const calls = [];
  const fakeDatabase = {
    async query(sql, values) {
      calls.push({ sql, values });
      return {
        rows: [{
          id: 9,
          anonymous_nickname: "לב-אמיץ-123",
          message: values[2],
          created_at: new Date("2026-06-15T10:00:00Z")
        }]
      };
    }
  };

  const saved = await saveChatMessage(
    fakeDatabase,
    { id: 1, anonymous_nickname: "לב-אמיץ-123" },
    "תודה שהקשבת לי היום"
  );

  assert.equal(calls.length, 1);
  assert.match(calls[0].sql, /INSERT INTO chat_messages/);
  assert.deepEqual(calls[0].values, [1, "לב-אמיץ-123", "תודה שהקשבת לי היום"]);
  assert.equal(saved.message, "תודה שהקשבת לי היום");
});

test("rejected courage wall posts never reach the database", async () => {
  let queryCount = 0;
  const fakeDatabase = { async query() { queryCount += 1; } };
  await assert.rejects(
    saveCouragePost(fakeDatabase, "encouragement", "Instagram: private_user"),
    (error) => error instanceof CourageWallError && error.code === "SOCIAL_HANDLE"
  );
  assert.equal(queryCount, 0);
});

test("safe courage wall posts are stored with parameterized values", async () => {
  const calls = [];
  const fakeDatabase = {
    async query(sql, values) {
      calls.push({ sql, values });
      return { rows: [{ id: 1, category: values[0], message: values[1] }] };
    }
  };
  const saved = await saveCouragePost(fakeDatabase, "compliment", "כל הכבוד שניסית שוב היום");
  assert.equal(calls.length, 1);
  assert.match(calls[0].sql, /INSERT INTO courage_wall_posts/);
  assert.deepEqual(calls[0].values, ["compliment", "כל הכבוד שניסית שוב היום"]);
  assert.equal(saved.category, "compliment");
});

test("startup cleanup permanently deletes previously stored unsafe messages", async () => {
  const calls = [];
  const fakeDatabase = {
    async query(sql, values) {
      calls.push({ sql, values });
      if (sql.startsWith("SELECT")) {
        return {
          rows: [
            { id: 1, message: "מפגר" },
            { id: 2, message: "אני בת 12" },
            { id: 3, message: "תודה שעזרת לי היום" }
          ]
        };
      }
      return { rowCount: values[0].length };
    }
  };

  const deleted = await deleteUnsafeStoredMessages(fakeDatabase);
  assert.equal(deleted, 2);
  assert.equal(calls.length, 2);
  assert.match(calls[1].sql, /DELETE FROM chat_messages/);
  assert.deepEqual(calls[1].values, [[1, 2]]);
});

test("passwords are hashed and validated with bcrypt", async () => {
  const password = "StrongPass123";
  const hash = await hashPassword(password);
  assert.notEqual(hash, password);
  assert.equal(await verifyPassword(password, hash), true);
  assert.equal(await verifyPassword("wrong-password", hash), false);
});
