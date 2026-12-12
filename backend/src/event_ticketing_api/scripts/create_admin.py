"""Create the first administrator account from the command line."""

import sys
from collections.abc import Callable
from getpass import getpass

from pydantic import ValidationError
from sqlalchemy.orm import Session

from event_ticketing_api.db.session import SessionLocal
from event_ticketing_api.services.auth import create_initial_admin


def _print_validation_errors(exc: ValidationError) -> None:
    """Show which field failed without echoing the rejected value."""
    for error in exc.errors(include_input=False, include_url=False):
        field = ".".join(str(part) for part in error["loc"])
        print(f"Error: {field}: {error['msg']}", file=sys.stderr)


def main(session_factory: Callable[[], Session] = SessionLocal) -> int:
    """Prompt for credentials and create the initial administrator."""
    email = input("Admin email: ").strip()
    password = getpass("Admin password: ")
    confirm_password = getpass("Confirm admin password: ")

    if password != confirm_password:
        print("Error: Passwords do not match.", file=sys.stderr)
        return 1

    db = session_factory()
    try:
        admin = create_initial_admin(db, email=email, password=password)
        print(f"Administrator account created successfully: {admin.email}")
        return 0
    except ValidationError as exc:  # must precede ValueError (it is a subclass)
        db.rollback()
        _print_validation_errors(exc)
        return 1
    except ValueError as exc:
        db.rollback()
        print(f"Error: {exc}", file=sys.stderr)
        return 1
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())