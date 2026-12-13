import { useEffect, useRef, useState } from "react";
import {
  listEvents,
  searchEvents,
  type EventFilters,
  type TicketEvent,
} from "../../../lib/api";
import EventCard from "../components/EventCard";
import NavBar from "../components/NavBar";
import FeaturedEventsSlider from "../components/FeaturedEventsSlider";

const eventCategories = [
  { label: "Concert", value: "concert" },
  { label: "Conference", value: "conference" },
  { label: "Sports", value: "sports" },
  { label: "Theatre", value: "theatre" },
];

function EventsPage() {
  const [events, setEvents] = useState<TicketEvent[] | null>(null);
  const [filters, setFilters] = useState<EventFilters>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const requestId = useRef(0);

  useEffect(() => {
    const currentRequest = ++requestId.current;

    listEvents()
      .then((results) => {
        if (currentRequest === requestId.current) {
          setEvents(results);
        }
      })
      .catch((reason: unknown) => {
        if (currentRequest === requestId.current) {
          setError(
            reason instanceof Error ? reason.message : "Unable to load events.",
          );
        }
      });

    return () => {
      requestId.current++;
    };
  }, []);

  async function runSearch(nextFilters: EventFilters) {
    const currentRequest = ++requestId.current;

    setFilters(nextFilters);
    setError("");
    setLoading(true);

    try {
      const results = await searchEvents(nextFilters);

      if (currentRequest === requestId.current) {
        setEvents(results);
      }
    } catch (reason: unknown) {
      if (currentRequest === requestId.current) {
        setError(
          reason instanceof Error ? reason.message : "Unable to search events.",
        );
      }
    } finally {
      if (currentRequest === requestId.current) {
        setLoading(false);
      }
    }
  }

  function handleNavbarSearch(nextFilters: EventFilters) {
    void runSearch(nextFilters);
  }

  function handleCategoryChange(category: string) {
    const nextFilters = { ...filters };

    if (category) {
      nextFilters.category = category;
    } else {
      delete nextFilters.category;
    }

    void runSearch(nextFilters);
  }

  async function handleClearFilters() {
    const currentRequest = ++requestId.current;

    setFilters({});
    setError("");
    setLoading(true);

    try {
      const results = await listEvents();

      if (currentRequest === requestId.current) {
        setEvents(results);
      }
    } catch (reason: unknown) {
      if (currentRequest === requestId.current) {
        setError(
          reason instanceof Error ? reason.message : "Unable to load events.",
        );
      }
    } finally {
      if (currentRequest === requestId.current) {
        setLoading(false);
      }
    }
  }

  return (
    <>
      <NavBar showEventSearch onEventSearch={handleNavbarSearch} />
      <FeaturedEventsSlider events={events ?? []} />

      <nav
        aria-label="Event categories"
        className="border-b border-slate-200 bg-white"
      >
        <div className="mx-auto flex max-w-6xl gap-3 overflow-x-auto px-4 py-4">
          {[{ label: "All Events", value: "" }, ...eventCategories].map(
            ({ label, value }) => (
              <button
                key={label}
                type="button"
                onClick={() => handleCategoryChange(value)}
                aria-pressed={(filters.category ?? "") === value}
                className={`shrink-0 rounded-full px-5 py-2 text-sm font-semibold transition ${
                  (filters.category ?? "") === value
                    ? "bg-indigo-600 text-white"
                    : "border border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:text-indigo-600"
                }`}
              >
                {label}
              </button>
            ),
          )}
        </div>
      </nav>

      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-3xl font-bold text-slate-900">Upcoming Events</h1>

          <button
            type="button"
            onClick={handleClearFilters}
            disabled={loading}
            className="rounded-lg border border-slate-300 px-5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
          >
            Clear filters
          </button>
        </div>

        {error && (
          <p role="alert" className="mb-4 text-red-600">
            {error}
          </p>
        )}

        {loading && (
          <p className="mb-4 text-slate-600" role="status">
            Loading events...
          </p>
        )}

        {!loading && !error && events === null && (
          <p className="text-slate-600" role="status">
            Loading events...
          </p>
        )}

        {!loading && !error && events?.length === 0 && (
          <p className="text-slate-600">
            {Object.values(filters).some((value) => Boolean(value))
              ? "No events match your search."
              : "No upcoming events yet."}
          </p>
        )}

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {events?.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      </main>
    </>
  );
}

export default EventsPage;
