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

Start your local PostgreSQL service and make sure the `ticket_booking_dev` and `ticket_booking_test` databases are available to the `ticket_booking_app` role. The database URLs are configured in `backend/.env`.

### Backend

```sh
cd backend
cp .env.example .env
# Replace the example passwords in both database URLs and set a local JWT secret.
uv sync
uv run alembic upgrade head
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

The event model and initial migration are in place. Authentication, event management endpoints, booking rules, and the finished interface are next. Test results and screenshots will be added as those deliverables are completed.

## My AI Usage

I used OpenAI Codex to brainstorm the stack and three-day implementation plan, review the repository layout, and create the initial project scaffold. The stack and layout decisions were discussed before implementation. I will review and understand generated changes, write backend behavior test-first, and use AI for targeted feedback and debugging while keeping the business rules and final design under my review. The `prompts/` directory contains the original session records or share links required by the assessment.

## Screenshots

Screenshots of the completed application will be added to `screenshots/` before submission.
