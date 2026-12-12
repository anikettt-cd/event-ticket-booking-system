import { CalendarDays, MapPin } from 'lucide-react'
import type { TicketEvent } from '../../../lib/api'

const priceFormat = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
})

const dateFormat = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

function bookingLabel(event: TicketEvent) {
  if (new Date(event.starts_at).getTime() <= Date.now()) return 'Started'
  if (event.available_seats === 0) return 'Sold out'
  return 'Book'
}

function EventCard({ event }: { event: TicketEvent }) {
  const label = bookingLabel(event)

  return (
    <article className="flex flex-col rounded-xl border border-slate-200 bg-white">
      <div className="flex-1 p-5">
        <p className="text-sm font-medium text-rose-600 capitalize">
          {event.category}
        </p>
        <h2 className="mt-1 text-xl font-bold text-slate-900">{event.name}</h2>
        <p className="mt-3 flex items-center gap-2 text-sm text-slate-600">
          <CalendarDays size={16} aria-hidden="true" />
          {dateFormat.format(new Date(event.starts_at))}
        </p>
        <p className="mt-1 flex items-center gap-2 text-sm text-slate-600">
          <MapPin size={16} aria-hidden="true" />
          <span>{event.venue}</span>
        </p>
      </div>

      <div className="flex items-center justify-between gap-3 border-t-2 border-dashed border-slate-200 p-5">
        <div>
          <p className="text-lg font-bold text-slate-900">
            {priceFormat.format(Number(event.ticket_price))}
          </p>
          <p className="text-xs text-slate-500">
            {`${event.available_seats} seats left`}
          </p>
        </div>
        <button
          type="button"
          disabled={label !== 'Book'}
          className="rounded-lg bg-rose-600 px-5 py-2 font-semibold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          {label}
        </button>
      </div>
    </article>
  )
}

export default EventCard
