# Event Ticket Booking System

A full-stack event ticket booking application built as an Incubyte take-home assessment. The project is in its initial scaffold stage.

## Technology

- Backend: Python, FastAPI, SQLAlchemy, Alembic, PostgreSQL, managed with `uv`
- Frontend: React, TypeScript, Vite, Tailwind CSS
- Tests: pytest for the backend; frontend checks will be documented as they are added

## Project layout

```text
backend/       FastAPI application and Python environment
frontend/      React single-page application
prompts/       Original AI session exports or share links
screenshots/   Screenshots of the finished application
```

Both applications use a `src/` directory for their source code.

## Local setup

### PostgreSQL

Start your local PostgreSQL service, then create a development database using your local PostgreSQL role:

```sh
createdb event_ticketing
```

The example connection string uses a local Unix socket and your operating-system username, matching PostgreSQL's usual Homebrew setup. If your server uses a different role, password, host, or port, update `DATABASE_URL` in `backend/.env` to match it.

### Backend

```sh
cd backend
cp .env.example .env
# Edit DATABASE_URL in .env for your local PostgreSQL role and password.
uv sync
PYTHONPATH=src uv run uvicorn event_ticketing_api.main:app --reload
```

The API returns `{"status":"ok","database":"connected"}` at `http://127.0.0.1:8000/api/health` when PostgreSQL is reachable, and returns `503` otherwise. Interactive docs are at `http://127.0.0.1:8000/docs`.

### Frontend

```sh
cd frontend
npm install
npm run dev
```

Vite prints the local address when it starts.

## Development status

The initial scaffold is in place. Authentication, event management, booking rules, database migrations, and the finished interface are next. Test results and screenshots will be added as those deliverables are completed.

## My AI Usage

I used OpenAI Codex to brainstorm the stack and three-day implementation plan, review the repository layout, and create the initial project scaffold. The stack and layout decisions were discussed before implementation. I will review and understand generated changes, write backend behavior test-first, and use AI for targeted feedback and debugging while keeping the business rules and final design under my review. The `prompts/` directory contains the original session records or share links required by the assessment.

## Screenshots

Screenshots of the completed application will be added to `screenshots/` before submission.
