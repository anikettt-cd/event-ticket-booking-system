import { useEffect, useState, type FormEvent } from 'react'
import {
  listEvents,
  searchEvents,
  type EventFilters,
  type TicketEvent,
} from '../../../lib/api'
import EventCard from '../components/EventCard'
import NavBar from '../components/NavBar'

const initialFilters = {
  name: '',
  venue: '',
  category: '',
  fromDate: '',
  toDate: '',
  minPrice: '',
  maxPrice: '',
}

function EventsPage() {
  const [events, setEvents] = useState<TicketEvent[] | null>(null)
  const [error, setError] = useState('')
  const [filters, setFilters] = useState(initialFilters)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    listEvents()
      .then(setEvents)
      .catch((reason: unknown) =>
        setError(
          reason instanceof Error ? reason.message : 'Unable to load events.',
        ),
      )
  }, [])

  function updateFilter(field: keyof typeof initialFilters, value: string) {
    setFilters((current) => ({ ...current, [field]: value }))
  }

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setLoading(true)

    const query: EventFilters = {}

    if (filters.name.trim()) query.name = filters.name.trim()
    if (filters.venue.trim()) query.venue = filters.venue.trim()
    if (filters.category.trim()) query.category = filters.category.trim()

    if (filters.fromDate) {
      query.start_after = new Date(
        `${filters.fromDate}T00:00:00`,
      ).toISOString()
    }

    if (filters.toDate) {
      query.start_before = new Date(
        `${filters.toDate}T23:59:59`,
      ).toISOString()
    }

    if (filters.minPrice) query.min_price = filters.minPrice
    if (filters.maxPrice) query.max_price = filters.maxPrice

    try {
      setEvents(await searchEvents(query))
    } catch (reason: unknown) {
      setError(
        reason instanceof Error ? reason.message : 'Unable to search events.',
      )
    } finally {
      setLoading(false)
    }
  }

  async function handleClear() {
    setFilters(initialFilters)
    setError('')
    setLoading(true)

    try {
      setEvents(await listEvents())
    } catch (reason: unknown) {
      setError(
        reason instanceof Error ? reason.message : 'Unable to load events.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <NavBar />

      <main className="mx-auto max-w-6xl px-4 py-8">
        <h1 className="mb-6 text-3xl font-bold text-slate-900">
          Upcoming events
        </h1>

        <form
          onSubmit={handleSearch}
          className="mb-8 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
              Name
              <input
                type="text"
                value={filters.name}
                onChange={(event) => updateFilter('name', event.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>

            <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
              Venue
              <input
                type="text"
                value={filters.venue}
                onChange={(event) => updateFilter('venue', event.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>

            <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
              Category
              <input
                type="text"
                value={filters.category}
                onChange={(event) =>
                  updateFilter('category', event.target.value)
                }
                className="rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>

            <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
              From date
              <input
                type="date"
                value={filters.fromDate}
                onChange={(event) =>
                  updateFilter('fromDate', event.target.value)
                }
                className="rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>

            <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
              To date
              <input
                type="date"
                value={filters.toDate}
                onChange={(event) => updateFilter('toDate', event.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>

            <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
              Min price
              <input
                type="number"
                min="0"
                value={filters.minPrice}
                onChange={(event) =>
                  updateFilter('minPrice', event.target.value)
                }
                className="rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>

            <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
              Max price
              <input
                type="number"
                min="0"
                value={filters.maxPrice}
                onChange={(event) =>
                  updateFilter('maxPrice', event.target.value)
                }
                className="rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
          </div>

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-indigo-600 px-5 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              Search
            </button>

            <button
              type="button"
              onClick={handleClear}
              disabled={loading}
              className="rounded-lg border border-slate-300 px-5 py-2 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            >
              Clear
            </button>
          </div>
        </form>

        {error && (
          <p role="alert" className="mb-4 text-red-600">
            {error}
          </p>
        )}

        {loading && (
          <p className="mb-4 text-slate-600">Loading events...</p>
        )}

        {!loading && !error && events === null && (
          <p className="text-slate-600">Loading events...</p>
        )}

        {!loading && !error && events?.length === 0 && (
          <p className="text-slate-600">
            {filters.name ||
            filters.venue ||
            filters.category ||
            filters.fromDate ||
            filters.toDate ||
            filters.minPrice ||
            filters.maxPrice
              ? 'No events match your search.'
              : 'No upcoming events yet.'}
          </p>
        )}

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {events?.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      </main>
    </div>
  )
}

export default EventsPage 