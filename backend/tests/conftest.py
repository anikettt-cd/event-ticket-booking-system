"""Safe defaults for importing the application in tests without a local .env."""

import os

os.environ.setdefault("DATABASE_URL", "postgresql+psycopg:///event_ticketing_test")
os.environ.setdefault("JWT_SECRET_KEY", "test-only-secret")
