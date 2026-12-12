import { useEffect, useState } from 'react'
import { listEvents, type TicketEvent } from '../../../lib/api'
import EventCard from '../components/EventCard'
import NavBar from '../components/NavBar'

function EventsPage() {
  const [events, setEvents] = useState<TicketEvent[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    listEvents()
      .then(setEvents)
      .catch((reason: unknown) =>
        setError(
          reason instanceof Error ? reason.message : 'Unable to load events.',
        ),
      )
  }, [])

  return (
    <div className="min-h-screen bg-slate-50">
      <NavBar />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <h1 className="mb-6 text-3xl font-bold text-slate-900">
          Upcoming events
        </h1>

        {error && (
          <p role="alert" className="text-red-600">
            {error}
          </p>
        )}
        {!error && events === null && (
          <p className="text-slate-600">Loading events...</p>
        )}
        {events?.length === 0 && (
          <p className="text-slate-600">No upcoming events yet.</p>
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
