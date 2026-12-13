import { useEffect, useState, type FormEvent } from "react";
import NavBar from "../../events/components/NavBar";
import { useAuth } from "../../auth/context/AuthContext";
import {
  addEventSeats,
  createEvent,
  deleteEvent,
  listEvents,
  updateEvent,
  type EventCreatePayload,
  type EventUpdatePayload,
  type TicketEvent,
} from "../../../lib/api";

type AdminView = "dashboard" | "manage" | "add";

const initialForm: EventCreatePayload = {
  name: "",
  venue: "",
  category: "",
  starts_at: "",
  ticket_price: "",
  capacity: 1,
  image_url: "",
};

function AdminEventsPage() {
  const { user } = useAuth();

  const rawName =
    (user as { name?: string; full_name?: string } | null)?.name ??
    (user as { full_name?: string } | null)?.full_name ??
    user?.email?.split("@")[0];
  const adminName = rawName
    ? rawName.charAt(0).toUpperCase() + rawName.slice(1)
    : "Admin";

  const [view, setView] = useState<AdminView>("dashboard");
  const [events, setEvents] = useState<TicketEvent[]>([]);
  const [form, setForm] = useState(initialForm);
  const [editingEvent, setEditingEvent] = useState<TicketEvent | null>(null);
  const [seatsEvent, setSeatsEvent] = useState<TicketEvent | null>(null);
  const [seats, setSeats] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function loadEvents() {
    try {
      setLoading(true);
      const result = await listEvents();
      setEvents(result);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load events.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadEvents();
  }, []);

  function clearMessages() {
    setError("");
    setSuccess("");
  }

  function updateField(field: keyof EventCreatePayload, value: string) {
    setForm((current) => ({
      ...current,
      [field]: field === "capacity" ? Number(value) : value,
    }));
  }

  function startEditing(event: TicketEvent) {
    setEditingEvent(event);
    clearMessages();
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearMessages();

    try {
      setLoading(true);

      const createdEvent = await createEvent({
        ...form,
        starts_at: new Date(form.starts_at).toISOString(),
        image_url: form.image_url || null,
      });

      setSuccess(
        `Event created successfully. Event code: ${createdEvent.event_code}`,
      );
      setForm(initialForm);
      await loadEvents();
      setView("manage");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create event.");
    } finally {
      setLoading(false);
    }
  }

  async function handleUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingEvent) return;

    clearMessages();

    const payload: EventUpdatePayload = {
      event_code: editingEvent.event_code,
      name: editingEvent.name,
      venue: editingEvent.venue,
      category: editingEvent.category,
      starts_at: editingEvent.starts_at,
      ticket_price: editingEvent.ticket_price,
      image_url: editingEvent.image_url ?? null,
    };

    try {
      setLoading(true);
      await updateEvent(editingEvent.id, payload);
      setSuccess("Event updated successfully.");
      setEditingEvent(null);
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update event.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(eventId: string) {
    if (!window.confirm("Are you sure you want to delete this event?")) return;

    clearMessages();

    try {
      setLoading(true);
      await deleteEvent(eventId);
      setSuccess("Event deleted successfully.");
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete event.");
    } finally {
      setLoading(false);
    }
  }

  async function handleAddSeats(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!seatsEvent) return;

    clearMessages();

    try {
      setLoading(true);
      await addEventSeats(seatsEvent.id, seats);
      setSuccess(`${seats} seats added successfully.`);
      setSeatsEvent(null);
      setSeats(1);
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to add seats.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <NavBar />

      <main className="mx-auto max-w-7xl px-4 py-10">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-rose-500">
              Administration
            </p>
            <h1 className="mt-2 text-3xl font-bold text-slate-900">
              Welcome, {adminName}
            </h1>
            <p className="mt-2 text-slate-600">
              Logged in as{" "}
              <span className="font-medium text-slate-900">
                {user?.email ?? "Admin"}
              </span>
            </p>
            <p className="mt-1 text-slate-600">
              Manage events, ticket inventory and event information.
            </p>
          </div>
        </div>

        <nav className="mb-8 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              setView("dashboard");
              setEditingEvent(null);
              setSeatsEvent(null);
              clearMessages();
            }}
            className="rounded-lg border border-slate-300 bg-white px-5 py-3 font-medium hover:bg-slate-100"
          >
            Dashboard
          </button>

          <button
            type="button"
            onClick={() => {
              setView("manage");
              setEditingEvent(null);
              setSeatsEvent(null);
              clearMessages();
              void loadEvents();
            }}
            className="rounded-lg border border-slate-300 bg-white px-5 py-3 font-medium hover:bg-slate-100"
          >
            Manage Events
          </button>

          <button
            type="button"
            onClick={() => {
              setView("add");
              setEditingEvent(null);
              setSeatsEvent(null);
              setForm(initialForm);
              clearMessages();
            }}
            className="rounded-lg bg-rose-500 px-5 py-3 font-medium text-white hover:bg-rose-600"
          >
            Add Event
          </button>
        </nav>

        {success && (
          <p
            role="status"
            className="mb-6 rounded-lg bg-green-50 p-4 text-green-700"
          >
            {success}
          </p>
        )}

        {error && (
          <p
            role="alert"
            className="mb-6 rounded-lg bg-red-50 p-4 text-red-700"
          >
            {error}
          </p>
        )}

        {view === "dashboard" && (
          <div className="grid gap-6 md:grid-cols-2">
            <button
              type="button"
              onClick={() => setView("manage")}
              className="rounded-xl border border-slate-200 bg-white p-8 text-left shadow-sm transition hover:border-rose-300 hover:shadow-md"
            >
              <h2 className="text-xl font-bold text-slate-900">
                Manage Events
              </h2>
              <p className="mt-2 text-slate-600">
                View, edit, delete events and manage ticket inventory.
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setForm(initialForm);
                setView("add");
              }}
              className="rounded-xl border border-slate-200 bg-white p-8 text-left shadow-sm transition hover:border-rose-300 hover:shadow-md"
            >
              <h2 className="text-xl font-bold text-slate-900">Add Event</h2>
              <p className="mt-2 text-slate-600">
                Create a new event and initialize its ticket capacity.
              </p>
            </button>
          </div>
        )}

        {view === "manage" && !editingEvent && (
          <section>
            <div className="mb-6 flex items-center justify-between gap-4">
              <h2 className="text-2xl font-bold text-slate-900">
                Manage Events
              </h2>
              <button
                type="button"
                onClick={() => void loadEvents()}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-medium hover:bg-slate-100"
              >
                Refresh
              </button>
            </div>

            {loading && (
              <p className="py-6 text-slate-600">Loading events...</p>
            )}

            {!loading && events.length === 0 && (
              <p className="rounded-xl bg-white p-8 text-center text-slate-600">
                No upcoming events found.
              </p>
            )}

            <div className="grid gap-5">
              {events.map((event) => (
                <article
                  key={event.id}
                  className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-rose-500">
                        {event.event_code}
                      </p>
                      <h3 className="mt-1 text-xl font-bold text-slate-900">
                        {event.name}
                      </h3>
                      <p className="mt-2 text-slate-600">
                        {event.venue} · {event.category}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        {new Date(event.starts_at).toLocaleString()}
                      </p>
                    </div>

                    <p className="font-semibold text-slate-900">
                      ₹{Number(event.ticket_price).toFixed(2)}
                    </p>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-4 rounded-lg bg-slate-50 p-4 sm:grid-cols-3">
                    <div>
                      <p className="text-sm text-slate-500">Capacity</p>
                      <p className="font-bold text-slate-900">
                        {event.capacity}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-slate-500">Available seats</p>
                      <p className="font-bold text-slate-900">
                        {event.available_seats}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-slate-500">Booked seats</p>
                      <p className="font-bold text-slate-900">
                        {event.capacity - event.available_seats}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => startEditing(event)}
                      className="rounded-lg bg-slate-900 px-4 py-2 font-medium text-white hover:bg-slate-700"
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => setSeatsEvent(event)}
                      className="rounded-lg border border-rose-500 px-4 py-2 font-medium text-rose-600 hover:bg-rose-50"
                    >
                      Add Seats
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleDelete(event.id)}
                      className="rounded-lg border border-red-300 px-4 py-2 font-medium text-red-600 hover:bg-red-50"
                    >
                      Delete
                    </button>
                  </div>

                  {seatsEvent?.id === event.id && (
                    <form
                      onSubmit={handleAddSeats}
                      className="mt-5 flex flex-wrap items-end gap-3"
                    >
                      <div>
                        <label
                          htmlFor="additional-seats"
                          className="mb-1 block text-sm font-medium"
                        >
                          Additional seats
                        </label>
                        <input
                          id="additional-seats"
                          type="number"
                          min="1"
                          step="1"
                          required
                          value={seats}
                          onChange={(e) => setSeats(Number(e.target.value))}
                          className="w-40 rounded-lg border border-slate-300 px-3 py-2"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={loading}
                        className="rounded-lg bg-rose-500 px-4 py-2 font-medium text-white disabled:opacity-50"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setSeatsEvent(null)}
                        className="rounded-lg border border-slate-300 px-4 py-2"
                      >
                        Cancel
                      </button>
                    </form>
                  )}
                </article>
              ))}
            </div>
          </section>
        )}

        {view === "add" && (
          <section>
            <h2 className="mb-6 text-2xl font-bold text-slate-900">
              Add Event
            </h2>
            <form
              onSubmit={handleCreate}
              className="grid gap-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm md:grid-cols-2"
            >
              <div>
                <label
                  htmlFor="name"
                  className="mb-1 block text-sm font-medium"
                >
                  Event name
                </label>
                <input
                  id="name"
                  required
                  maxLength={255}
                  value={form.name}
                  onChange={(e) => updateField("name", e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div>
                <label
                  htmlFor="venue"
                  className="mb-1 block text-sm font-medium"
                >
                  Venue
                </label>
                <input
                  id="venue"
                  required
                  maxLength={255}
                  value={form.venue}
                  onChange={(e) => updateField("venue", e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div>
                <label
                  htmlFor="category"
                  className="mb-1 block text-sm font-medium"
                >
                  Category
                </label>
                <input
                  id="category"
                  required
                  maxLength={50}
                  value={form.category}
                  onChange={(e) => updateField("category", e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div>
                <label
                  htmlFor="starts_at"
                  className="mb-1 block text-sm font-medium"
                >
                  Start date and time
                </label>
                <input
                  id="starts_at"
                  type="datetime-local"
                  required
                  value={form.starts_at}
                  onChange={(e) => updateField("starts_at", e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div>
                <label
                  htmlFor="ticket_price"
                  className="mb-1 block text-sm font-medium"
                >
                  Ticket price
                </label>
                <input
                  id="ticket_price"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={form.ticket_price}
                  onChange={(e) => updateField("ticket_price", e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div>
                <label
                  htmlFor="capacity"
                  className="mb-1 block text-sm font-medium"
                >
                  Capacity
                </label>
                <input
                  id="capacity"
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={form.capacity}
                  onChange={(e) => updateField("capacity", e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="image_url"
                  className="mb-1 block text-sm font-medium"
                >
                  Cover image URL
                </label>
                <input
                  id="image_url"
                  type="url"
                  value={form.image_url ?? ""}
                  onChange={(e) => updateField("image_url", e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div className="md:col-span-2 flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-lg bg-rose-500 px-5 py-3 font-medium text-white disabled:opacity-50"
                >
                  {loading ? "Creating..." : "Save Event"}
                </button>
                <button
                  type="button"
                  onClick={() => setView("dashboard")}
                  className="rounded-lg border border-slate-300 px-5 py-3 font-medium"
                >
                  Cancel
                </button>
              </div>
            </form>
          </section>
        )}

        {editingEvent && (
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-bold text-slate-900">Edit Event</h2>
              <button
                type="button"
                onClick={() => setEditingEvent(null)}
                className="rounded-lg border border-slate-300 px-4 py-2"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleUpdate} className="grid gap-5 md:grid-cols-2">
              <div>
                <label
                  htmlFor="edit-event-code"
                  className="mb-1 block text-sm font-medium"
                >
                  Event code
                </label>
                <input
                  id="edit-event-code"
                  value={editingEvent.event_code}
                  readOnly
                  className="w-full rounded-lg border border-slate-300 bg-slate-100 px-3 py-2"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-name"
                  className="mb-1 block text-sm font-medium"
                >
                  Event name
                </label>
                <input
                  id="edit-name"
                  required
                  maxLength={255}
                  value={editingEvent.name}
                  onChange={(e) =>
                    setEditingEvent({ ...editingEvent, name: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-venue"
                  className="mb-1 block text-sm font-medium"
                >
                  Venue
                </label>
                <input
                  id="edit-venue"
                  required
                  maxLength={255}
                  value={editingEvent.venue}
                  onChange={(e) =>
                    setEditingEvent({ ...editingEvent, venue: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-category"
                  className="mb-1 block text-sm font-medium"
                >
                  Category
                </label>
                <input
                  id="edit-category"
                  required
                  maxLength={50}
                  value={editingEvent.category}
                  onChange={(e) =>
                    setEditingEvent({
                      ...editingEvent,
                      category: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-starts-at"
                  className="mb-1 block text-sm font-medium"
                >
                  Start date and time
                </label>
                <input
                  id="edit-starts-at"
                  type="datetime-local"
                  required
                  value={editingEvent.starts_at.slice(0, 16)}
                  onChange={(e) =>
                    setEditingEvent({
                      ...editingEvent,
                      starts_at: new Date(e.target.value).toISOString(),
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-ticket-price"
                  className="mb-1 block text-sm font-medium"
                >
                  Ticket price
                </label>
                <input
                  id="edit-ticket-price"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={editingEvent.ticket_price}
                  onChange={(e) =>
                    setEditingEvent({
                      ...editingEvent,
                      ticket_price: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="edit-image-url"
                  className="mb-1 block text-sm font-medium"
                >
                  Cover image URL
                </label>
                <input
                  id="edit-image-url"
                  type="url"
                  value={editingEvent.image_url ?? ""}
                  onChange={(e) =>
                    setEditingEvent({
                      ...editingEvent,
                      image_url: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div className="md:col-span-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-lg bg-rose-500 px-5 py-3 font-medium text-white disabled:opacity-50"
                >
                  {loading ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </section>
        )}
      </main>
    </div>
  );
}

export default AdminEventsPage;