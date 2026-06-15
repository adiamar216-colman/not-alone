# Not Alone - Social Courage Platform

לא לבד is a responsive Hebrew website that helps teens practice social courage, find supportive content, and participate safely in an anonymous community.

## Features

- Hebrew RTL landing page
- Daily animated courage wheel with 35 challenges
- One shared challenge per Israel calendar day, persisted in PostgreSQL
- Daily social situation question with three reflective choices
- Local courage points and unlockable achievement badges
- PostgreSQL-backed Wall of Courage for encouragements, compliments, and brave moments
- Subtle project credits naming the nine student creators
- Registration and login with bcrypt password hashing
- Secure HTTP-only session cookies
- Automatically generated anonymous nicknames
- Registered-user-only community chat
- Community guidelines gate before chat access
- Server-side offensive-language, harassment, spam, and personal-information checks
- Age disclosure is blocked as personal information
- Message reporting and automatic hiding after three different reports
- Previously stored unsafe chat messages are permanently deleted during server startup
- PostgreSQL migrations that run automatically during startup
- Existing anonymous feelings wall with local fallback
- SEO metadata and Google Search Console verification

## Technology

- HTML, CSS, and vanilla JavaScript
- Node.js and Express
- PostgreSQL with `pg`
- bcrypt password hashing
- JWT session cookies
- Railway deployment

## Local Setup

```bash
npm install
npm test
npm start
```

Open `http://localhost:3000`.

Without `DATABASE_URL`, public content, points, the daily situation, and the daily wheel still work. Account, chat, and Wall of Courage APIs return `503`. The older feelings wall falls back to browser storage.

## Environment Variables

```text
PORT=3000
DATABASE_URL=postgresql://USER:PASSWORD@HOST:PORT/DATABASE
JWT_SECRET=replace-with-a-long-random-secret
```

Generate a strong secret locally with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Add the generated value as `JWT_SECRET` in the Railway web service. Do not commit real secrets to Git. If it is temporarily missing, the server generates a secure in-memory secret, but all login sessions reset whenever Railway restarts the service.

## Railway Deployment

1. Connect Railway to `adiamar216-colman/not-alone`.
2. Add PostgreSQL to the same Railway project.
3. In the web service variables, reference the database service's `DATABASE_URL`.
4. Add `JWT_SECRET` with a long random value.
5. Deploy the latest `main` branch.
6. Railway starts the app with `node server.js` from the `Procfile`.

The app runs all SQL files in `migrations/` automatically before accepting traffic. Applied migration names are recorded in `schema_migrations`.

## Database Tables

- `users`: account email, bcrypt password hash, anonymous nickname, guidelines acceptance, suspension state
- `daily_challenges`: saved challenge for each date
- `chat_messages`: anonymous chat messages and visibility status
- `message_reports`: one report per user per message
- `anonymous_feelings`: public feelings wall
- `courage_wall_posts`: moderated encouragements, compliments, and brave moments
- `schema_migrations`: applied migration history

## API Overview

- `GET /api/health`
- `GET /api/challenges/daily`
- `GET /api/situations/daily`
- `GET /api/courage-wall`
- `POST /api/courage-wall`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `POST /api/auth/accept-guidelines`
- `GET /api/chat/messages`
- `POST /api/chat/messages`
- `POST /api/chat/messages/:id/report`

## Test Checklist After Deployment

1. Open `/api/health` and confirm `databaseConfigured` is `true`.
2. Spin the wheel in two browsers and confirm the same daily challenge appears.
3. Complete the daily challenge and confirm 10 points appear and the first badge unlocks.
4. Answer the daily social situation and confirm 3 more points are awarded only once.
5. Add a safe encouragement to the Wall of Courage and refresh to confirm it persists.
6. Try posting a phone number or offensive message to the wall and confirm it is rejected and not displayed.
7. Register with an email and password of at least eight characters.
8. Log out and log back in.
9. Confirm only the generated anonymous nickname is visible in chat.
10. Accept the guidelines and send a supportive message.
11. Try a phone number, email address, URL, or blocked word and confirm it is rejected.
12. Report the same test message from three different accounts and confirm it becomes hidden.
13. Refresh the page and confirm the session and chat messages persist.

## Security Notes

- Passwords are hashed with bcrypt and never stored in plain text.
- Authentication cookies are HTTP-only, SameSite=Lax, and Secure on Railway.
- SQL values are parameterized.
- Chat write endpoints are rate-limited.
- Client-rendered content uses `textContent` to reduce XSS risk.
- The moderation layer is a basic protection, not a substitute for active adult oversight or professional crisis support.

Gunicorn and WhiteNoise are not needed because this is a Node/Express application.
