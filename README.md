# Task Manager

A full-stack task management app: **Node.js + Express** API, **SQLite** (Node built-in `node:sqlite`) database, and a dependency-free **vanilla JS** frontend served by the same server.

## Features
- Create, view, edit and delete tasks (title, description, status, priority, due date)
- Filter by status and priority, search by title, sort, and paginate
- Confirmation dialog before deleting
- Loading, success, empty-result and error states; responsive layout; light/dark theme
- Server-side validation with field-level errors; proper 400/404 responses
- Data persists in a SQLite file, so it survives restarts

## Prerequisites
- Node.js 22.5 or newer (npm included)

## Setup and run
```bash
npm install
cp .env.example .env     # optional; defaults work without it
npm start
```
Open http://localhost:3000. On first start the database is created from `db/schema.sql` and filled with sample data from `db/seed.sql`.

Environment variables (all optional):

| Variable  | Default            | Purpose              |
|-----------|--------------------|----------------------|
| `PORT`    | `3000`             | HTTP port            |
| `DB_PATH` | `./data/tasks.db`  | SQLite file location |

To reset the data, stop the server and delete the `data/` folder.

### Tests
```bash
npm test
```

### Docker (optional)
```bash
docker compose up --build
```

## Project structure
```
db/schema.sql      table definition with CHECK constraints
db/seed.sql        sample tasks
src/db.js          opens the DB, applies schema, seeds when empty
src/validate.js    input validation
src/app.js         Express routes
src/server.js      entry point
public/            frontend (index.html, styles.css, app.js)
tests/             API tests (node:test)
```

## Data model
`tasks(id, title, description, status, priority, due_date, created_at, updated_at)`
- `status`: `todo` | `in_progress` | `done`
- `priority`: `low` | `medium` | `high`
- `due_date`: optional `YYYY-MM-DD`

## API
| Method | Endpoint          | Description |
|--------|-------------------|-------------|
| GET    | `/api/tasks`      | List tasks. Query: `status`, `priority`, `search`, `sort` (`created_at`, `title`, `due_date`, `priority`), `order` (`asc`/`desc`), `page`, `limit` (max 50). Returns `{ data, meta }` |
| POST   | `/api/tasks`      | Create a task. Returns `201` and the task |
| GET    | `/api/tasks/:id`  | Get one task |
| PUT    | `/api/tasks/:id`  | Update a task (send the full task) |
| DELETE | `/api/tasks/:id`  | Delete a task. Returns `204` |

Errors: `400` with `{ error, details: { field: message } }` for invalid input, `404` when a task does not exist, `500` for unexpected failures.

## Design notes
- The frontend calls the API with `fetch`; the same Express server serves the static files, so there is no CORS setup.
- All SQL uses prepared statements (no SQL injection); sort columns come from a whitelist.
- The UI builds DOM with `textContent`, so task text can't inject HTML.
- Validation runs on the server and again in the database via `CHECK` constraints.

## Possible improvements
Authentication, per-user tasks, soft delete, UI tests, and a migration tool for future schema changes.
