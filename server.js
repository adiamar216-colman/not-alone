const express = require("express");
const path = require("path");
const { Pool } = require("pg");

const app = express();
const port = process.env.PORT || 3000;
const publicDir = __dirname;
const maxMessageLength = 180;
const blockedWords = [
  "stupid",
  "idiot",
  "hate",
  "kill",
  "טיפש",
  "מטומטם",
  "שונא",
  "להרוג",
  "קללה"
];

let pool = null;
let dbReady = false;

if (process.env.DATABASE_URL) {
  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.PGSSLMODE === "no-verify" ? { rejectUnauthorized: false } : undefined
  });
}

app.use(express.json({ limit: "20kb" }));
app.use(express.static(publicDir, {
  extensions: ["html"],
  setHeaders(response, filePath) {
    if (filePath.endsWith(".html")) {
      response.setHeader("Cache-Control", "no-cache");
    }
  }
}));

function containsBlockedWord(text) {
  const normalizedText = text.toLowerCase();
  return blockedWords.some((word) => normalizedText.includes(word.toLowerCase()));
}

async function ensureDatabase() {
  if (!pool || dbReady) return Boolean(pool);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS anonymous_feelings (
      id SERIAL PRIMARY KEY,
      message TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  dbReady = true;
  return true;
}

app.get("/api/health", (request, response) => {
  response.json({
    ok: true,
    databaseConfigured: Boolean(pool)
  });
});

app.get("/api/feelings", async (request, response) => {
  if (!pool) {
    response.status(503).json({ error: "Database is not configured." });
    return;
  }

  try {
    await ensureDatabase();
    const result = await pool.query(
      "SELECT id, message, created_at FROM anonymous_feelings ORDER BY created_at DESC LIMIT 8"
    );
    response.json({
      feelings: result.rows.map((row) => ({
        id: row.id,
        message: row.message,
        createdAt: row.created_at
      }))
    });
  } catch (error) {
    console.error("Failed to load feelings:", error);
    response.status(500).json({ error: "Could not load feelings." });
  }
});

app.post("/api/feelings", async (request, response) => {
  if (!pool) {
    response.status(503).json({ error: "Database is not configured." });
    return;
  }

  const message = String(request.body.message || "").trim();

  if (message.length < 4) {
    response.status(400).json({ error: "Message is too short." });
    return;
  }

  if (message.length > maxMessageLength) {
    response.status(400).json({ error: "Message is too long." });
    return;
  }

  if (containsBlockedWord(message)) {
    response.status(400).json({ error: "Message contains blocked words." });
    return;
  }

  try {
    await ensureDatabase();
    const result = await pool.query(
      "INSERT INTO anonymous_feelings (message) VALUES ($1) RETURNING id, message, created_at",
      [message]
    );
    const row = result.rows[0];
    response.status(201).json({
      feeling: {
        id: row.id,
        message: row.message,
        createdAt: row.created_at
      }
    });
  } catch (error) {
    console.error("Failed to save feeling:", error);
    response.status(500).json({ error: "Could not save feeling." });
  }
});

app.get("*", (request, response) => {
  response.sendFile(path.join(publicDir, "index.html"));
});

app.listen(port, () => {
  console.log(`Not Alone is running on port ${port}`);
});
