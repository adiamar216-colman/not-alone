const test = require("node:test");
const assert = require("node:assert/strict");
const { challenges, getDailyChallenge } = require("../src/challenges");
const { moderateMessage } = require("../src/moderation");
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

test("moderation blocks offensive language and personal information", () => {
  assert.equal(moderateMessage("אתה טיפש").code, "OFFENSIVE_LANGUAGE");
  assert.equal(moderateMessage("הטלפון שלי 050-123-4567").code, "PERSONAL_INFO");
  assert.equal(moderateMessage("email me at teen@example.com").code, "PERSONAL_INFO");
  assert.equal(moderateMessage("היום היה קשה, תודה שהקשבת").allowed, true);
});

test("passwords are hashed and validated with bcrypt", async () => {
  const password = "StrongPass123";
  const hash = await hashPassword(password);
  assert.notEqual(hash, password);
  assert.equal(await verifyPassword(password, hash), true);
  assert.equal(await verifyPassword("wrong-password", hash), false);
});
