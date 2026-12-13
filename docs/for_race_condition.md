Let's settle this properly before writing code. Race conditions are one of the most important engineering decisions in this project because ticket inventory is a shared resource.

My recommendation is to use PostgreSQL atomic conditional updates, with transactions and database constraints. We do not need Redis locks, Python locks, or a separate queue for this problem.
1. The problem we're solving
Imagine an event has only 1 seat remaining.

Two customers send booking requests at almost exactly the same time:
- Customer A requests 1 ticket.
- Customer B requests 1 ticket.
A naive implementation might do this:
event = db.get(Event, event_id)if event.available_seats >= tickets:    event.available_seats -= tickets    db.commit()



The problem is that both requests can read available_seats = 1 before either commits.

Both conclude that a seat is available. Both create bookings.
Possible result: overselling
The important lesson: reading inventory and then updating it in separate operations is not concurrency-safe.
2. Our approach: atomic conditional UPDATE
Instead, PostgreSQL will check availability and decrement inventory as one indivisible database operation.

Conceptually:
UPDATE events
SET available_seats = available_seats - :tickets
WHERE id = :event_id
  AND available_seats >= :tickets
  AND starts_at > NOW()
RETURNING id, ticket_price;


Notice what changed.

We are no longer:
1. Reading the available seats.
2. Checking the quantity in Python.
3. Updating the available seats.
PostgreSQL performs the check and update together.
How PostgreSQL handles two simultaneous requests
Suppose only one seat remains.
Initial inventory
1 seat

Customer A
Gets row lock first
Conditional update succeeds. Inventory becomes 0.

Customer B
Waits for row lock
After A commits, PostgreSQL rechecks the condition. available_seats >= 1 is false.



Final inventory
0 seats
One confirmed booking. The other request receives an insufficient-inventory response.

This works under PostgreSQL's default READ COMMITTED isolation level. PostgreSQL obtains a row-level lock for the update and re-evaluates the WHERE condition after a concurrent updater commits.
3. The complete booking transaction
The inventory update and booking insertion must belong to the same transaction.

Our intended flow:
Incoming booking request

Authenticated customer + event ID + ticket quantity


Step 1 — Atomic inventory reservation

Decrement only if the event is upcoming and enough seats exist.


Step 2 — Create booking

Store customer, event, ticket quantity, unit-price snapshot and total price.


Step 3 — Commit transaction
Both operations succeed


If anything fails

Roll back the transaction. The inventory decrement is undone, and no partial booking remains.


One implementation detail matters: authentication already queries the database, which can start SQLAlchemy's automatic transaction. We must account for that rather than blindly calling db.begin() and causing a nested-transaction error.

We'll have one clear transaction owner for the booking operation and explicitly commit or roll back.
4. Cancellation must also be concurrency-safe
Consider a customer double-clicking Cancel, or two cancellation requests arriving simultaneously.

We should not simply read the booking status and then restore inventory.

Instead, first perform a conditional update:
UPDATE bookings
SET status = 'cancelled',
    cancelled_at = NOW()
WHERE id = :booking_id
  AND user_id = :user_id
  AND status = 'confirmed'
RETURNING event_id, tickets;


Only the request that successfully changes the status receives a returned row.

That request restores the inventory in the same transaction.

The second request finds no matching confirmed booking and cannot restore the seats again.

We will also ensure the event has not started before allowing cancellation.
5. Why not use other concurrency mechanisms?
Approach	Decision	Reason
PostgreSQL atomic UPDATE	Use	Directly protects shared inventory
Database transaction	Use	Keeps inventory and booking consistent
Database CHECK constraints	Use	Prevent invalid quantities and inventory
SELECT FOR UPDATE	Not needed initially	Atomic conditional UPDATE already locks the updated row
Python threading locks	Don't use	Only coordinate threads in one process
Redis distributed locks	Don't use	Adds complexity without solving a problem the database cannot already solve
Serializable isolation	Not needed	READ COMMITTED is sufficient for this conditional-update design

6. What about multiple API servers?
This is an important architectural point.

Suppose tomorrow we deploy three FastAPI instances:
- API server 1
- API server 2
- API server 3
All three connect to the same PostgreSQL database.

Even if requests reach different servers, PostgreSQL coordinates concurrent updates to the same event row.

Therefore, the protection works across processes and across machines, not just within one FastAPI instance.

This is why the database is the correct authority for ticket inventory.
7. Final architecture decision
Recommended final approach
Our booking system will use:
1. Request-scoped SQLAlchemy sessions.
2. PostgreSQL READ COMMITTED isolation.
3. Atomic conditional inventory decrement.
4. A single transaction for inventory reservation and booking creation.
5. Conditional status transition for cancellation.
6. Inventory restoration in the same cancellation transaction.
7. Database constraints and restrictive foreign keys.
8. Real concurrency tests using independent database connections.
One limitation to understand: this prevents overselling and duplicate cancellation effects, but it doesn't automatically prevent duplicate bookings if a client retries after a network timeout. That is a separate problem called idempotency. We can decide whether to implement an idempotency key as an additional feature, depending on the assessment scope.

One question before we finalize
Do you want us to implement idempotency keys as well?

My recommendation for this assessment is to keep the initial implementation focused on inventory race conditions and cancellation correctness, and not introduce idempotency unless we have time to test it properly.