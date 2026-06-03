# Not Alone - Social Courage Platform

לא לבד is a warm Hebrew website that helps teens understand social courage, feel less alone, and take small brave steps in social situations.

The project is built as an independent student initiative and respectfully acknowledges Shavot Association in the footer.

## Features

- Hebrew RTL landing page
- Responsive navigation and layout
- Social courage explanations, challenges, tips, and scenarios
- Anonymous feelings wall
- Client-side and server-side bad-word blocking
- PostgreSQL support for persisted anonymous feelings
- SEO metadata, Open Graph tags, Twitter/X tags, favicon, and Google verification file

## Tech Stack

- HTML
- CSS
- Vanilla JavaScript
- Node.js
- Express
- PostgreSQL with `pg`

## Local Development

Install dependencies:

```bash
npm install
```

Run the app:

```bash
npm start
```

Open:

```text
http://localhost:3000
```

Without `DATABASE_URL`, the site still works and the feelings wall falls back to local browser storage.

## Railway Deployment

This project is ready for Railway with:

- `Procfile`
- `package.json`
- `server.js`

Railway start command:

```text
node server.js
```

The `Procfile` already contains:

```text
web: node server.js
```

## PostgreSQL Setup On Railway

1. Add a PostgreSQL database to the Railway project.
2. Connect the database service to this web service.
3. Make sure the web service has the `DATABASE_URL` environment variable.
4. Deploy the app.

The server creates this table automatically on first database use:

```sql
CREATE TABLE IF NOT EXISTS anonymous_feelings (
  id SERIAL PRIMARY KEY,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

## Important Notes

- You do not need Gunicorn.
- You do not need WhiteNoise.
- Gunicorn and WhiteNoise are mainly relevant for Python/Django apps.
- This project uses Node/Express, so Railway can run it with `node server.js`.

## Environment Variables

```text
PORT=3000
DATABASE_URL=postgresql://USER:PASSWORD@HOST:PORT/DATABASE
```

Railway usually provides `PORT` and `DATABASE_URL` automatically.

## License

Educational project.
