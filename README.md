# Sweety: Blood Glucose Tracker

A small web app where a diabetes patient records up to 4 blood glucose readings a day and views daily, month-to-date and previous-month reports.

**Stack:** Node.js + Express API, PostgreSQL, React (Vite). Plain JavaScript, no TypeScript.

![Dashboard](screenshots/2-dashboard.png)

## What it does

- Sign up and log in (passwords hashed with bcrypt, login kept with a JWT token)
- Add, view, edit and delete readings (date, slot, value in mg/dl)
- Clear error messages for all 5 validation rules, shown in the UI
- Reports: daily (with each reading and its slot), month-to-date, previous month. Each shows highest, lowest, average (1 decimal) and count, with a friendly empty state
- Users only ever see their own readings
- Bonus done: pagination on `GET /readings`, `docker-compose.yml` for PostgreSQL, and a line chart of daily average readings over the month (hand-drawn SVG, no chart library; the shaded band is the 70–140 mg/dl target range, hover a point for its date and value)

## Requirements

- Node.js 20 or newer
- PostgreSQL 14 or newer (or Docker, see below)

## Install

```bash
git clone https://github.com/sai-vam-reddy/sweety-glucose-tracker.git sweety && cd sweety
cp .env.example .env          # then edit JWT_SECRET (see the comment inside)
cd server && npm install
cd ../client && npm install
```

## Set up the database

Option A, Docker (easiest). From the project root:

```bash
docker compose up -d          # starts PostgreSQL and creates both databases
```

Option B, PostgreSQL already installed:

```bash
psql -U postgres -c "CREATE USER sweety WITH PASSWORD 'sweety' CREATEDB;"
psql -U postgres -c "CREATE DATABASE sweety OWNER sweety;"
psql -U postgres -c "CREATE DATABASE sweety_test OWNER sweety;"   # used only by the tests
```

Then create the tables and the demo data:

```bash
cd server
npm run migrate               # creates tables (safe to run again)
npm run seed                  # demo user + about 2 months of sample readings (safe to run again)
```

Demo login: **demo@sweety.app** / **Demo@1234**

## Run

Two terminals:

```bash
cd server && npm run dev      # API on http://localhost:4000
cd client && npm run dev      # app on http://localhost:5173
```

Open http://localhost:5173. In development, Vite forwards `/api/...` to the server, so there are no CORS problems.

## Run the tests

```bash
cd server && npm test
```

The tests use `TEST_DATABASE_URL` (a separate database, **emptied on every run**). 23 tests cover:
the validation rules, report date ranges (including January and leap years), register/login and hashing, users not seeing each other's data, add/edit/delete, 4-per-day and one-per-slot rules (including simultaneous requests), pagination, and report numbers.

`npm test` sets `NODE_ENV=test` in POSIX shell style. On Windows, run it from Git Bash or WSL.

## Environment variables

All listed in `.env.example` with comments. The important ones: `DATABASE_URL`, `TEST_DATABASE_URL`, `JWT_SECRET`, `APP_TIMEZONE`.

## API

| Method and path | Purpose |
|---|---|
| `POST /auth/register` | `{name, email, password}` → `{token, user}` |
| `POST /auth/login` | `{email, password}` → `{token, user}` |
| `GET /readings?page=1&limit=20&date=YYYY-MM-DD` | Your readings, newest first. `date` is optional. Returns `{data, page, limit, total}` |
| `POST /readings` | `{date, slot, value}`. Slots: `morning`, `after_breakfast`, `after_lunch`, `after_dinner` |
| `PUT /readings/:id` | Same body, edits your reading |
| `DELETE /readings/:id` | Deletes your reading |
| `GET /reports?date=YYYY-MM-DD` | `daily`, `monthToDate`, `monthly` (previous month), each with `highest`, `lowest`, `average`, `count` |

Everything except `/auth/*` needs the header `Authorization: Bearer <token>`. Errors look like `{"error": "message", "field": "value"}`.

## Project layout

```
server/src      app.js, routes/ (auth, readings, reports), validation.js, dates.js, auth.js
server/db       schema.sql
server/scripts  migrate.js, seed.js
server/test     units.test.js, api.test.js
client/src      App.jsx, api.js, components/ (AuthForm, Dashboard, ReadingForm, ReadingList, Reports, ReadingChart)
```

## Notes

### Assumptions

- **"Today" uses one time zone.** The rule "date cannot be in the future" compares with today's date in `APP_TIMEZONE` (default `UTC`; `.env.example` sets `Asia/Kolkata`). A real multi-country app would use each user's own time zone.
- **Dates are plain `YYYY-MM-DD` text**, never time-zone-adjusted timestamps, so a reading cannot move to a different day.
- **Previous month** means the whole calendar month before the selected date's month (selected 15 Oct → 1 Sep to 30 Sep, as in the brief).
- **Order of the day rules.** When a day already has 4 readings, any new reading shows "You can add only 4 readings per day." The duplicate-slot message shows when the day has fewer than 4. (With only 4 slots, checking in the other order would make the 4-per-day message impossible to ever see.) The database also enforces one reading per slot per day, so two requests at the same moment cannot create a duplicate.
- **Value** must be digits only: `120.5`, `1e2` and `abc` are all rejected with the range message.
- **Editing** follows the same rules as adding. A reading can keep its own slot, but cannot move onto a slot that is taken.
- **Reports for a future date** are allowed and simply show the empty state.
- **Email** is not case-sensitive. Password: 8 to 72 characters.
- A wrong email and a wrong password give the same message on purpose, so the API does not reveal which emails have accounts.
- The login token is stored in the browser's `localStorage` for 7 days.
- A reading's slot label uses "a"/"an" as needed ("a Morning (fasting) reading", "an After lunch reading").

### What I would improve with more time

- Safer login: rate limiting, a token in an `httpOnly` cookie instead of `localStorage`, password reset, email verification
- Frontend tests (React Testing Library) for the reading form, and a few end-to-end browser tests
- Previous/next buttons for days and months, and chart data fetched by date range instead of paging through recent readings
- Per-user time zone; "mg/dl or mmol/l" setting
- Highlight readings that are too high or too low, and export a report as PDF for the doctor
- A proper migration tool instead of one `schema.sql`, and a Dockerfile for the app itself
- Redis caching of reports and a reminder job (the bonus items I skipped)

### Medical note

This is a record-keeping demo. It does not give medical advice and does not mark readings as good or bad.
