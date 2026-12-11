# Event Ticket Booking API

FastAPI backend with a `src/` package layout. From this directory:

```sh
cp .env.example .env
uv sync
uv run alembic upgrade head
PYTHONPATH=src uv run uvicorn event_ticketing_api.main:app --reload
```

`GET /api/health` checks PostgreSQL and returns `503` if the database cannot be reached. Interactive API docs are at `/docs`.

The development and test database URLs and token settings are read from `backend/.env`. The app uses `DATABASE_URL`; pytest switches it to `TEST_DATABASE_URL` before importing the app. SQLAlchemy models use the shared base and request-scoped session in `event_ticketing_api.db.session`; Alembic migrations live in `migrations/`.

Run the backend checks from this directory with:

```sh
uv run pytest
uv run ruff check src migrations tests
```
