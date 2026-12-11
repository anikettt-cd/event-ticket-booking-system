# Event Ticket Booking API

FastAPI backend with a `src/` package layout. From this directory:

```sh
cp .env.example .env
uv sync
uv run uvicorn event_ticketing_api.main:app --reload
```

The scaffold currently exposes `GET /api/health`, which checks PostgreSQL and returns `503` if the database cannot be reached. Interactive API docs are at `/docs`.

The database URL and token settings are read from `backend/.env`. SQLAlchemy models use the shared base and request-scoped session in `event_ticketing_api.database`; Alembic migrations live in `migrations/`.

Run the backend checks from this directory with:

```sh
uv run pytest
uv run ruff check src migrations tests
```
