const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { pool } = require("./db");

const cookieName = "not_alone_session";
const isProduction = Boolean(process.env.RAILWAY_ENVIRONMENT || process.env.NODE_ENV === "production");
const jwtSecret = process.env.JWT_SECRET || crypto.randomBytes(48).toString("hex");

if (isProduction && !process.env.JWT_SECRET) {
  console.warn("JWT_SECRET is not configured. Sessions will reset when this service restarts.");
}

const adjectives = ["אמיץ", "רגיש", "סקרן", "נעים", "קשוב", "זוהר", "שקט", "טוב", "חכם", "מחזק"];
const nouns = ["לב", "כוכב", "אור", "גל", "שביל", "גשר", "קול", "חיוך", "ניצוץ", "חבר"];

function generateAnonymousNickname() {
  const adjective = adjectives[Math.floor(Math.random() * adjectives.length)];
  const noun = nouns[Math.floor(Math.random() * nouns.length)];
  const number = Math.floor(100 + Math.random() * 900);
  return `${noun}-${adjective}-${number}`;
}

function hashPassword(password) {
  return bcrypt.hash(password, 12);
}

function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

function createSessionToken(userId) {
  return jwt.sign({ sub: String(userId) }, jwtSecret, { expiresIn: "7d", issuer: "not-alone" });
}

function setSessionCookie(response, token) {
  response.cookie(cookieName, token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/"
  });
}

function clearSessionCookie(response) {
  response.clearCookie(cookieName, { httpOnly: true, secure: isProduction, sameSite: "lax", path: "/" });
}

async function requireAuth(request, response, next) {
  const token = request.cookies[cookieName];
  if (!token) {
    response.status(401).json({ error: "Login is required." });
    return;
  }

  try {
    const payload = jwt.verify(token, jwtSecret, { issuer: "not-alone" });
    const result = await pool.query(
      `SELECT id, anonymous_nickname, guidelines_accepted_at, is_suspended
       FROM users WHERE id = $1`,
      [payload.sub]
    );
    const user = result.rows[0];
    if (!user || user.is_suspended) {
      clearSessionCookie(response);
      response.status(401).json({ error: "Session is no longer valid." });
      return;
    }
    request.user = user;
    next();
  } catch (error) {
    clearSessionCookie(response);
    response.status(401).json({ error: "Session is no longer valid." });
  }
}

function requireGuidelines(request, response, next) {
  if (!request.user.guidelines_accepted_at) {
    response.status(403).json({ error: "Community guidelines must be accepted first.", code: "GUIDELINES_REQUIRED" });
    return;
  }
  next();
}

module.exports = {
  createSessionToken,
  hashPassword,
  requireAuth,
  requireGuidelines,
  setSessionCookie,
  clearSessionCookie,
  verifyPassword,
  generateAnonymousNickname
};
