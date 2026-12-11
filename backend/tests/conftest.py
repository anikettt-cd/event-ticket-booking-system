"""Route application imports to the dedicated test database."""

import os

from event_ticketing_api.core.config import get_settings

settings = get_settings()
os.environ["DATABASE_URL"] = settings.test_database_url.get_secret_value()
get_settings.cache_clear()
