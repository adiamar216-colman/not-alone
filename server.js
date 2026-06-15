const express = require("express");
const path = require("path");
const cookieParser = require("cookie-parser");
const rateLimit = require("express-rate-limit");
const { pool, databaseConfigured, runMigrations } = require("./src/db");
const { challenges, getDailyChallenge } = require("./src/challenges");
const {
  createSessionToken,
  hashPassword,
  requireAuth,
  requireGuidelines,
  setSessionCookie,
  clearSessionCookie,
  verifyPassword,
  generateAnonymousNickname
} = require("./src/auth");
const { moderateMessage } = require("./src/moderation");
const { ModerationError, saveChatMessage } = require("./src/chat-service");
const { deleteUnsafeStoredMessages } = require("./src/moderation-cleanup");
const { CourageWallError, saveCouragePost } = require("./src/courage-wall-service");
const { getDailySituation } = require("./src/situations");

const app = express();
const port = process.env.PORT || 3000;
const publicDir = __dirname;
const maxChatMessageLength = 500;

app.set("trust proxy", 1);
app.use(express.json({ limit: "24kb" }));
app.use(cookieParser());
app.use(express.static(publicDir, {
  extensions: ["html"],
  setHeaders(response, filePath) {
    if (filePath.endsWith(".html")) response.setHeader("Cache-Control", "no-cache");
  }
}));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many attempts. Please try again later." }
});

const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Please wait before sending more messages." }
});

function requireDatabase(request, response, next) {
  if (!databaseConfigured) {
    response.status(503).json({ error: "Database is not configured." });
    return;
  }
  next();
}

function publicUser(row) {
  return {
    id: row.id,
    anonymousNickname: row.anonymous_nickname,
    guidelinesAccepted: Boolean(row.guidelines_accepted_at)
  };
}

app.get("/api/health", (request, response) => {
  response.json({ ok: true, databaseConfigured });
});

app.get("/api/challenges/daily", async (request, response) => {
  try {
    response.json(await getDailyChallenge(pool));
  } catch (error) {
    console.error("Failed to load daily challenge:", error);
    response.json(await getDailyChallenge(null));
  }
});

app.get("/api/challenges", (request, response) => {
  response.json({ challenges });
});

app.get("/api/situations/daily", (request, response) => {
  response.json(getDailySituation());
});

app.get("/api/courage-wall", requireDatabase, async (request, response) => {
  try {
    const result = await pool.query(
      `SELECT id, category, message, created_at
       FROM courage_wall_posts
       WHERE status = 'approved'
       ORDER BY created_at DESC
       LIMIT 18`
    );
    response.json({ posts: result.rows.map((row) => ({
      id: row.id,
      category: row.category,
      message: row.message,
      createdAt: row.created_at
    })) });
  } catch (error) {
    console.error("Failed to load courage wall:", error);
    response.status(500).json({ error: "Could not load courage wall." });
  }
});

app.post("/api/courage-wall", chatLimiter, requireDatabase, async (request, response) => {
  try {
    const post = await saveCouragePost(pool, request.body.category, request.body.message);
    response.status(201).json({ post });
  } catch (error) {
    if (error instanceof CourageWallError) {
      response.status(400).json({ error: error.publicMessage, code: error.code });
      return;
    }
    console.error("Failed to save courage post:", error);
    response.status(500).json({ error: "Could not save courage post." });
  }
});

app.get("/api/feelings", requireDatabase, async (request, response) => {
  try {
    const result = await pool.query(
      "SELECT id, message, created_at FROM anonymous_feelings ORDER BY created_at DESC LIMIT 8"
    );
    response.json({ feelings: result.rows.map((row) => ({
      id: row.id,
      message: row.message,
      createdAt: row.created_at
    })) });
  } catch (error) {
    console.error("Failed to load feelings:", error);
    response.status(500).json({ error: "Could not load feelings." });
  }
});

app.post("/api/feelings", chatLimiter, requireDatabase, async (request, response) => {
  const message = String(request.body.message || "").trim();
  const moderation = moderateMessage(message, 180);
  if (!moderation.allowed) {
    response.status(400).json({ error: moderation.publicMessage, code: moderation.code });
    return;
  }

  try {
    const result = await pool.query(
      "INSERT INTO anonymous_feelings (message) VALUES ($1) RETURNING id, message, created_at",
      [message]
    );
    const row = result.rows[0];
    response.status(201).json({ feeling: {
      id: row.id,
      message: row.message,
      createdAt: row.created_at
    } });
  } catch (error) {
    console.error("Failed to save feeling:", error);
    response.status(500).json({ error: "Could not save feeling." });
  }
});

app.post("/api/auth/register", authLimiter, requireDatabase, async (request, response) => {
  const email = String(request.body.email || "").trim().toLowerCase();
  const password = String(request.body.password || "");

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    response.status(400).json({ error: "Please enter a valid email address." });
    return;
  }
  if (password.length < 8 || password.length > 72) {
    response.status(400).json({ error: "Password must contain 8-72 characters." });
    return;
  }

  try {
    const passwordHash = await hashPassword(password);
    let user = null;

    for (let attempt = 0; attempt < 8 && !user; attempt += 1) {
      const nickname = generateAnonymousNickname();
      try {
        const result = await pool.query(
          `INSERT INTO users (email, password_hash, anonymous_nickname)
           VALUES ($1, $2, $3)
           RETURNING id, anonymous_nickname, guidelines_accepted_at`,
          [email, passwordHash, nickname]
        );
        user = result.rows[0];
      } catch (error) {
        if (error.code === "23505" && error.constraint === "users_anonymous_nickname_key") continue;
        throw error;
      }
    }

    if (!user) throw new Error("Could not generate a unique anonymous nickname.");
    setSessionCookie(response, createSessionToken(user.id));
    response.status(201).json({ user: publicUser(user) });
  } catch (error) {
    if (error.code === "23505") {
      response.status(409).json({ error: "An account with this email already exists." });
      return;
    }
    console.error("Registration failed:", error);
    response.status(500).json({ error: "Could not create account." });
  }
});

app.post("/api/auth/login", authLimiter, requireDatabase, async (request, response) => {
  const email = String(request.body.email || "").trim().toLowerCase();
  const password = String(request.body.password || "");

  try {
    const result = await pool.query(
      `SELECT id, password_hash, anonymous_nickname, guidelines_accepted_at, is_suspended
       FROM users WHERE LOWER(email) = $1`,
      [email]
    );
    const user = result.rows[0];

    if (!user || !(await verifyPassword(password, user.password_hash))) {
      response.status(401).json({ error: "Email or password is incorrect." });
      return;
    }
    if (user.is_suspended) {
      response.status(403).json({ error: "This account is temporarily suspended." });
      return;
    }

    setSessionCookie(response, createSessionToken(user.id));
    response.json({ user: publicUser(user) });
  } catch (error) {
    console.error("Login failed:", error);
    response.status(500).json({ error: "Could not log in." });
  }
});

app.post("/api/auth/logout", (request, response) => {
  clearSessionCookie(response);
  response.status(204).end();
});

app.get("/api/auth/me", requireDatabase, requireAuth, async (request, response) => {
  response.json({ user: publicUser(request.user) });
});

app.post("/api/auth/accept-guidelines", requireDatabase, requireAuth, async (request, response) => {
  const result = await pool.query(
    `UPDATE users SET guidelines_accepted_at = NOW() WHERE id = $1
     RETURNING id, anonymous_nickname, guidelines_accepted_at`,
    [request.user.id]
  );
  response.json({ user: publicUser(result.rows[0]) });
});

app.get("/api/chat/messages", requireDatabase, requireAuth, requireGuidelines, async (request, response) => {
  try {
    const result = await pool.query(
      `SELECT id, anonymous_nickname, message, created_at
       FROM chat_messages
       WHERE status = 'visible'
       ORDER BY created_at DESC
       LIMIT 50`
    );
    response.json({ messages: result.rows.reverse().map((row) => ({
      id: row.id,
      nickname: row.anonymous_nickname,
      message: row.message,
      createdAt: row.created_at
    })) });
  } catch (error) {
    console.error("Failed to load chat:", error);
    response.status(500).json({ error: "Could not load chat messages." });
  }
});

app.post("/api/chat/messages", chatLimiter, requireDatabase, requireAuth, requireGuidelines, async (request, response) => {
  const message = String(request.body.message || "").trim();

  try {
    const savedMessage = await saveChatMessage(pool, request.user, message, maxChatMessageLength);
    response.status(201).json({ message: savedMessage });
  } catch (error) {
    if (error instanceof ModerationError) {
      console.warn("Blocked chat message", { userId: request.user.id, reason: error.code });
      response.status(400).json({ error: error.publicMessage, code: error.code });
      return;
    }
    console.error("Failed to send chat message:", error);
    response.status(500).json({ error: "Could not send message." });
  }
});

app.post("/api/chat/messages/:id/report", chatLimiter, requireDatabase, requireAuth, requireGuidelines, async (request, response) => {
  const messageId = Number.parseInt(request.params.id, 10);
  const reason = String(request.body.reason || "פגיעה או תוכן לא מתאים").trim().slice(0, 160);

  if (!Number.isInteger(messageId) || messageId <= 0) {
    response.status(400).json({ error: "Invalid message." });
    return;
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const messageResult = await client.query("SELECT id FROM chat_messages WHERE id = $1 FOR UPDATE", [messageId]);
    if (!messageResult.rows[0]) {
      await client.query("ROLLBACK");
      response.status(404).json({ error: "Message not found." });
      return;
    }
    await client.query(
      `INSERT INTO message_reports (message_id, reporter_user_id, reason)
       VALUES ($1, $2, $3)
       ON CONFLICT (message_id, reporter_user_id) DO NOTHING`,
      [messageId, request.user.id, reason]
    );
    const countResult = await client.query(
      "SELECT COUNT(*)::int AS count FROM message_reports WHERE message_id = $1",
      [messageId]
    );
    const reportCount = countResult.rows[0].count;
    if (reportCount >= 3) {
      await client.query("UPDATE chat_messages SET status = 'hidden' WHERE id = $1", [messageId]);
    }
    await client.query("COMMIT");
    response.json({ reported: true, hidden: reportCount >= 3 });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Failed to report message:", error);
    response.status(500).json({ error: "Could not report message." });
  } finally {
    client.release();
  }
});

app.get("*", (request, response) => {
  response.sendFile(path.join(publicDir, "index.html"));
});

async function startServer() {
  if (databaseConfigured) {
    await runMigrations();
    const deletedCount = await deleteUnsafeStoredMessages(pool);
    if (deletedCount > 0) console.log(`Deleted ${deletedCount} unsafe stored chat message(s)`);
  }
  app.listen(port, () => console.log(`Not Alone is running on port ${port}`));
}

startServer().catch((error) => {
  console.error("Server startup failed:", error);
  process.exit(1);
});
