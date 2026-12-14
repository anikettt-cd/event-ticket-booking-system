# Event Ticket Booking System

A full-stack event ticket booking application. Customers register, discover
upcoming events, book tickets and manage their bookings. Administrators manage
events and ticket availability through a dedicated admin interface.

Built for the Incubyte TDD kata with FastAPI, PostgreSQL, React and Tailwind CSS.

## Live Application

- **Frontend:** [https://event-ticket-booking-system-fronten-gamma.vercel.app](https://event-ticket-booking-system-fronten-gamma.vercel.app)
- **Backend API:** [https://event-ticket-booking-system-8ps8.onrender.com](https://event-ticket-booking-system-8ps8.onrender.com)
- **API Documentation (Swagger):** [https://event-ticket-booking-system-8ps8.onrender.com/docs](https://event-ticket-booking-system-8ps8.onrender.com/docs)
- **Health Check:** [https://event-ticket-booking-system-8ps8.onrender.com/api/health](https://event-ticket-booking-system-8ps8.onrender.com/api/health)


for live deployed website
**Live demo accounts for admin **
> inactivity can take around 30 seconds while the service wakes up.

- **Admin email:** `admin@gmail.com`
- **Admin password:** `On Google From in link section where i provided the link for website for Incubyte recruiter's`
> The backend runs on Render's free tier, so the first request after a period of
> inactivity can take around 30 seconds while the service wakes up so please give 30 sec of your precious time 

**Demo accounts.** An admin account and a customer account for the live demo are
provided in the submission message, not in this public file. The demo data is
disposable and may be reset.

## Table of Contents

1. [Features](#features)
2. [Screenshots](#screenshots)
3. [Technology Stack](#technology-stack)
4. [Project Structure](#project-structure)
5. [Running Locally](#running-locally)
6. [Environment Configuration](#environment-configuration)
7. [API Reference](#api-reference)
8. [Business Rules](#business-rules)
9. [Design Decisions](#design-decisions)
10. [Testing and Test Report](#testing-and-test-report)
11. [Development Process](#development-process)
12. [My AI Usage](#my-ai-usage)
13. [Deployment](#deployment)
14. [Documentation](#documentation)
15. [Known Limitations and Future Improvements](#known-limitations-and-future-improvements)

## Features

### Customer Features

- User registration and login with JWT-based authentication.
- Browse and discover upcoming events.
- Search and filter events by name, venue, category, date range and price range.
- View event details and ticket availability.
- Book tickets with a ticket-count picker. The Book button is disabled when an
  event is sold out or has already started.
- View personal booking history with status and total price.
- Cancel eligible bookings (only before the event starts).
- Responsive interface for desktop and mobile devices.

### Admin Features

- Dedicated administrator interface, visible only to admin accounts.
- Create, update and delete events.
- Add ticket inventory (seats) to events.
- Manage event information and poster images (by image URL).
- View and manage event listings.

### Backend Features

- RESTful API built with FastAPI.
- SQLAlchemy ORM with PostgreSQL and Alembic migrations.
- Database constraints: unique event code, non-negative seats and prices, booking
  integrity with restrictive foreign keys.
- JWT authentication with required claims, Argon2 password hashing.
- Role-based authorization enforced on the server for administrator operations.
- Booking validation and ticket availability checks.
- Transaction-safe booking and cancellation, covered by concurrency tests.
- A command-line script to create the first administrator.
- CORS configuration through environment variables.
- Health-check endpoint.

## Screenshots

### Events Dashboard
![Events Dashboard](<screenshots/Events dashboard.png>)

### Login and Registration
![Login and Registration](<screenshots/login_and_registratio.png>)

### Event Booking
![Event Booking](<screenshots/book_event.png>)

### My Bookings
![My Bookings](<screenshots/my_bookings.png>)

### Admin Dashboard
![Admin Dashboard](<screenshots/admin.png>)

### Mobile View
![Mobile View](<screenshots/mobile.png>)

### API Documentation
![Swagger API Documentation](<screenshots/swagger.png>)

### Additional Application Screenshot
![Additional Screenshot](<screenshots/Screenshot 2026-12-12 at 3.37.04 PM.png>)

## Technology Stack

### Frontend

- React with TypeScript
- Vite
- React Router
- Tailwind CSS
- Vitest and React Testing Library

### Backend

- Python 3.12, FastAPI, Pydantic
- SQLAlchemy and Alembic
- PostgreSQL (development, tests and production)
- PyJWT and Argon2 (pwdlib)
- pytest

### Deployment

- Vercel for the frontend
- Render for the backend
- Hosted PostgreSQL for the production database

The project uses a real PostgreSQL database everywhere. No in-memory database is
used.

## Project Structure

```
.
├── README.md
├── ROADMAP.md
├── backend/
│   ├── README.md
│   ├── alembic.ini
│   ├── migrations/
│   │   └── versions/
│   ├── pyproject.toml
│   ├── src/
│   │   └── event_ticketing_api/
│   ├── tests/
│   └── uv.lock
├── docs/
│   ├── for_race_condition.md
│   └── improvement.md
├── frontend/
│   ├── README.md
│   ├── public/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   ├── features/
│   │   ├── lib/
│   │   └── assets/
│   ├── tests/
│   ├── package.json
│   ├── vercel.json
│   └── vite.config.ts
├── local_data.sql
├── prompts/
│   ├── README.md
│   ├── chatgpt/
│   ├── claude/
│   └── gemini/
└── screenshots/
```

On the backend, dependencies point one way: routes call services, and services
use models and the database session. Routes handle HTTP concerns only, services
hold the business rules, and models describe persistence and constraints.

## Running Locally

### Prerequisites

- Python 3.12 or compatible
- [uv](https://docs.astral.sh/uv/) (used for backend dependencies)
- Node.js and npm
- PostgreSQL
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/anikettt-cd/event-ticket-booking-system.git
cd event-ticket-booking-system

### 2. Create the Databases

Create one database for development and a separate one for tests. The tests run
against PostgreSQL and clear tables, so never point them at data you care about.

Run:
createdb event_ticket_booking
createdb event_ticket_booking_test

versions - 
psql (PostgreSQL) 18.6 (Homebrew)
createdb (PostgreSQL) 18.6 (Homebrew)

Commands
CREATE ROLE ticket_booking_app WITH LOGIN PASSWORD 'your_secure_password';

CREATE DATABASE event_ticket_booking OWNER ticket_booking_app;

CREATE DATABASE event_ticket_booking_test OWNER ticket_booking_app;


### 3. Backend Setup

```bash
cd backend
uv sync --group dev
source .venv/bin/activate        # Windows: .venv\Scripts\activate
```

Create `backend/.env` with the database connection, the JWT secret and the
allowed frontend origins (see [Environment Configuration](#environment-configuration)).

Apply the database migrations:

```bash
alembic upgrade head
```

Start the backend:

```bash
uvicorn event_ticketing_api.main:app --reload
```

- API: http://127.0.0.1:8000
- Swagger documentation: http://127.0.0.1:8000/docs

### 4. Create the First Administrator for local running 

Public registration only creates customers, so the first administrator is created
from the command line. From the `backend` directory, with the correct database
configured:

```bash
python -m event_ticketing_api.scripts.create_admin
```

for live deployed website
**Live demo accounts for admin **

- **Admin email:** `admin@gmail.com`
- **Admin password:** `On Google From with in link section `

**Administrator access and security:** The application supports a single administrator account, created through a dedicated command-line script. Public registration is restricted to customer accounts, and users cannot assign themselves administrator privileges. The demo administrator credentials are provided here specifically to allow the reviewer to test the live admin interface.

The live demo data is disposable and may be modified during testing.

### 5. Frontend Setup

In a separate terminal:

```bash
cd frontend
npm install
```

Create `frontend/.env.local`:

```
VITE_API_BASE_URL=http://127.0.0.1:8000
```

Start the development server:

```bash
npm run dev
```

The frontend is available at the URL printed by Vite, typically
http://localhost:5173.

### 6. Run the Tests

```bash
# backend (from /backend)
pytest

# frontend (from /frontend)
npm test
```

## Environment Configuration

**Frontend**

| Variable | Description |
|---|---|
| `VITE_API_BASE_URL` | Base URL of the backend API |

**Backend**

The backend reads its settings from the environment (a local `backend/.env` file
in development). The exact variable names are defined in
`backend/src/event_ticketing_api/core/config.py` and described in
`backend/README.md`. At minimum, configure:

| Setting | Purpose |
|---|---|
| Database URL | PostgreSQL connection string |
| JWT secret key | Secret used to sign tokens; use a long random value |
| `CORS_ORIGINS` | Allowed frontend origins, including the deployed frontend URL |

Do not commit `.env` files, credentials, secret keys or production database URLs.

## API Reference

The complete, always-current reference with request and response schemas is the
Swagger documentation at
[`/docs`](https://event-ticket-booking-system-8ps8.onrender.com/docs). Summary:

### Auth

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/api/auth/register` | public | Register a customer (any client-supplied role is ignored) |
| POST | `/api/auth/login` | public | Returns `access_token`, `token_type` and `expires_in` |
| GET | `/api/auth/me` | token | The current user's safe profile (id, email, role) |

### Events (all require a valid token)

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/api/events` | any user | Upcoming events in start order |
| GET | `/api/events/search` | any user | Filter by name, venue, category, date range and price range |
| POST | `/api/events` | admin | Create an event |
| PUT | `/api/events/{id}` | admin | Update an event |
| DELETE | `/api/events/{id}` | admin | Delete an event (409 if it has bookings) |
| POST | `/api/events/{id}/add-seats` | admin | Add seats, body `{ "seats": 50 }` |

### Bookings (all require a valid token)

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/api/events/{id}/book` | any user | Book tickets, body `{ "tickets": 2 }` |
| GET | `/api/bookings/me` | any user | The current user's bookings |
| POST | `/api/bookings/{id}/cancel` | booking owner | Cancel a booking |

### Health

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | Reports service and database connectivity |

Each event has a unique ID, a unique event code, name, venue, category
(`concert`, `conference`, `sports`, `theatre`), a timezone-aware date and time,
ticket price and seats available.

**Error responses:** 401 for a missing, invalid or expired token; 403 when the
user lacks the required role; 404 for an unknown event or booking; 409 for
conflicts (duplicate email, duplicate event code, event with existing bookings);
422 for validation errors such as an invalid ticket count.

## Business Rules

Each rule is enforced by the backend and covered by tests.

| Rule | Behaviour |
|---|---|
| Unique event code | Creating or updating an event with an existing code is rejected with a clear error. Also enforced by a database unique constraint. |
| Ticket count | Must be a whole number of at least 1 and no more than the seats available. Invalid requests are rejected and the seat count does not change. |
| No past events | An event whose start time has passed cannot be booked. |
| Booking record | Stores the user, event, ticket count, total price (price at booking time × tickets), booking time and status (`confirmed` or `cancelled`). Later price changes do not alter existing bookings. |
| Cancellation | Only the booking's owner can cancel, and only before the event starts. Cancelling marks the booking cancelled and returns the tickets to the event. A booking cannot be cancelled twice. |
| Concurrency | Booking and cancellation are transaction-safe, so simultaneous requests cannot oversell the last seat or restore seats twice. See `docs/for_race_condition.md`. |

## Design Decisions

These are the points where the specification was silent or open to
interpretation.

1. **"Protected" events endpoints require a token, not admin rights.** The
   specification lists the Events endpoints under "Events (Protected)" and marks
   create, update and delete separately as "Admin only". Listing and searching
   therefore require login, and the admin role is checked in addition for
   modifications.
2. **Deleting an event that has bookings returns 409.** Booking records are
   history, and the foreign keys restrict deletion, so bookings are never silently
   removed. An event without bookings is deleted normally. A cancel-instead flow
   was considered and left as future work.
3. **Public registration only creates customers.** A role sent by a client is
   ignored. There is deliberately no sign-up path to admin.
4. **The first admin is created from the command line.** The script validates
   input with the same rules as registration, refuses to run if an admin exists,
   never promotes an existing customer, never echoes the password (including in
   validation errors) and returns proper exit codes. One administrator is a
   deliberate scope limit.
5. **The user's role is read from the database on every request,** not trusted
   from the token. Tokens require `sub`, `iat` and `exp`, and the signing
   algorithm is pinned.
6. **Login failures are uniform.** An unknown email and a wrong password return
   the same message, and a dummy password check runs for unknown emails.
7. **Frontend rules are small pure functions** (whether an event can be booked or
   a booking cancelled at a given time), so button states are unit tested. The
   backend remains the source of truth.
8. **Out of scope on purpose:** email notifications, payments and refunds.

## Testing and Test Report

### Backend

**Latest recorded result: 81 tests passed** against a real PostgreSQL test
database. The only warning is a deprecation notice from the Starlette test client
in a third-party package.

The suite covers:

- Authentication and registration, JWT validation (expired, malformed, missing
  claims) and the admin guard
- Event model constraints and the events API, including role rules, search,
  duplicate codes, update, delete (including the 409 case) and adding seats
- Booking model constraints and the bookings API, including quantity validation,
  ownership, started events, the price snapshot and the sold-out boundary
- Booking concurrency: no overselling, cancellation restoring seats once,
  booking and cancellation racing, cancellation versus event rescheduling
- The administrator creation command (success, password mismatch, second admin,
  password never echoed)
- Database configuration and the health endpoint

Run from the `backend` directory:

```bash
pytest -v
```

To measure coverage:

```bash
pip install pytest-cov
pytest --cov=event_ticketing_api --cov-report=term-missing
```

### Frontend

The frontend uses Vitest and React Testing Library. The tests cover the
application components, event discovery, user interactions and the rules behind
the Book and Cancel buttons.

Run from the `frontend` directory:

```bash
npm test
```

Run the production build:

```bash
npm run build
```

## Development Process

- **Test-driven development.** Features were built Red, Green, Refactor. The
  early backend commits (registration, event schema) are separate `test:` and
  `feat:` commits. In later commits the three phases are written out in the
  commit body, together with a `Verified:` line recording the test results.
- **Small, descriptive commits** narrate the work: scaffolding, PostgreSQL
  persistence, authentication, events and bookings, concurrency hardening and
  the frontend.
- **AI co-authorship.** Every commit where an AI tool helped has a
  `Co-authored-by:` trailer.
- **Fresh repository.** This repository was created for this assessment and does
  not reuse any earlier Incubyte kata.

## My AI Usage

### Tools used

| Tool | Where it was used |
|---|---|
| **OpenAI Codex** | Project scaffold, PostgreSQL configuration and sessions, the event model and migration, registration, login and JWT authentication, event management and the Booking model. |
| **ChatGPT** | Booking retrieval and cancellation, aligning routes with the assessment paths, admin seat management, protecting the events endpoints, handling event deletion with existing bookings, concurrency and transaction-safety review, the initial-admin service and script, and frontend implementation and tests such as the My Bookings page. |
| **Claude (Anthropic)** | Reviewing the backend test suite against the specification to find gaps, advising on the interpretation of "Protected" endpoints, reviewing the admin bootstrap script and the auth layer, planning the frontend structure and visual design, advising on commit-message format, and drafting this README. |
| **Gemini** | `<describe what you used Gemini for>` |

### How I used them

- **Interpreting the specification:** deciding how to handle ambiguous points,
  such as what "Protected" means and what should happen when an event with
  bookings is deleted.
- **Test design:** asking for edge cases I had not considered, then writing and
  adjusting tests so each one checks a specific rule.
- **Implementation help:** first drafts of services, routes and components, which
  I reviewed, ran against the tests and changed.
- **Code review:** second opinions on transaction safety, authentication and the
  admin script, followed by fixes.
- **Deployment and documentation:** troubleshooting deployment issues and
  structuring the README.

The complete, unedited AI conversations are in the [`prompts/`](prompts/)
directory, organised by tool.

### Reflection

<!--
EDIT THIS SECTION IN YOUR OWN WORDS before submitting. The assessment asks for
your reflection and you will be asked about it in the interview. The text below
is a draft to react to, not a finished answer.
-->

AI made me noticeably faster on repetitive work such as test scaffolding, schema
boilerplate and first drafts of components, and it was most valuable as a
reviewer. Asking what could go wrong surfaced real issues: overselling under
concurrent bookings, a password that could be echoed in a validation error, and
specification rules that had no test yet.

It was least reliable when it assumed things about code it could not see, so I
treated its output as proposals, ran them against the test suite, and kept the
decisions that mattered my own: what "Protected" means, what happens when an
event with bookings is deleted, and keeping the admin model to a single bootstrap
account. Writing the failing test first remained my guard against accepting
plausible but wrong code.

What I would do differently is keep the AI sessions and commit trailers
consistent from the first commit, and write more of the frontend tests before the
components, as I did on the backend.

## Deployment

### Frontend: Vercel

- Root directory: `frontend`
- Build command: `npm run build`
- Output directory: `dist`
- Environment variable: `VITE_API_BASE_URL`

```
VITE_API_BASE_URL=https://event-ticket-booking-system-8ps8.onrender.com
```

`frontend/vercel.json` rewrites all routes to `index.html` so that deep links and
page refreshes work in the single-page app.

### Backend: Render

- Root directory: `backend`
- Build command: `python -m pip install .`
- Start command:

```bash
alembic upgrade head && uvicorn event_ticketing_api.main:app --host 0.0.0.0 --port $PORT
```
Had to run this both because render don't give shell 🙂
Configure the production database URL, the JWT secret and `CORS_ORIGINS` in the
Render environment. `CORS_ORIGINS` must include the deployed frontend origin.

The first administrator on the live database is created by running the
administrator command against the production database URL.

## Documentation

- `backend/README.md`: backend-specific information
- `frontend/README.md`: frontend-specific information
- `docs/for_race_condition.md`: notes on the booking concurrency design
- `docs/improvement.md`: improvement notes
- `ROADMAP.md`: project roadmap
- `prompts/`: AI usage records

## Known Limitations and Future Improvements

- **One administrator.** Multiple admins, password reset and an audit trail could
  be added through a protected admin-management endpoint.
- **An event with bookings cannot be deleted** (409). A cancel-instead flow that
  marks the event and its bookings cancelled and notifies customers is the
  natural next step.
- **No email notifications, payments or refunds.** The cancellation path is where
  a notifier and a refund hook would attach.
- **Access tokens only.** There are no refresh tokens; users log in again after
  expiry.
- Possible additions: QR-code ticket verification, administrator analytics,
  event recommendations and end-to-end browser tests.

## Credits

- Login background photo: free to use iamge 
- Event poster images: gemini
