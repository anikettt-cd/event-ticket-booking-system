# Event Ticket Booking API

FastAPI backend with a `src/` package layout. From this directory:

```sh
cp .env.example .env
uv sync
uv run uvicorn event_ticketing_api.main:app --reload
```

The scaffold currently exposes `GET /api/health`. Interactive API docs are at `/docs`.
