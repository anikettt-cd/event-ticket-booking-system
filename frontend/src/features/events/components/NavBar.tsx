import { useEffect, useState, type FormEvent } from 'react'
import { Link, NavLink } from 'react-router-dom'
import {
  Search,
  Ticket,
  X,
  MapPin,
  SlidersHorizontal,
} from 'lucide-react'
import { useAuth } from '../../auth/context/AuthContext'
import {
  listEvents,
  type EventFilters,
  type TicketEvent,
} from '../../../lib/api'

interface NavBarProps {
  showEventSearch?: boolean
  onEventSearch?: (filters: EventFilters) => void
}

const categories = [
  { label: 'All', value: '' },
  { label: 'Concerts', value: 'concert' },
  { label: 'Conferences', value: 'conference' },
  { label: 'Sports', value: 'sports' },
  { label: 'Theatre', value: 'theatre' },
]

function NavBar({
  showEventSearch = false,
  onEventSearch,
}: NavBarProps) {
  const { logout, user } = useAuth()
  const isAdmin = user?.role === 'admin'

  const rawName =
    (user as { name?: string; full_name?: string } | null)?.name ??
    (user as { full_name?: string } | null)?.full_name ??
    user?.email?.split('@')[0]
  const displayName = rawName
    ? rawName.charAt(0).toUpperCase() + rawName.slice(1)
    : ''

  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [venue, setVenue] = useState('')
  const [priceRange, setPriceRange] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [events, setEvents] = useState<TicketEvent[]>([])

  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      return JSON.parse(
        localStorage.getItem('recent_event_searches') || '[]',
      )
    } catch {
      return []
    }
  })

  useEffect(() => {
    if (!showEventSearch) return

    listEvents()
      .then(setEvents)
      .catch(() => setEvents([]))
  }, [showEventSearch])

  const venues = [...new Set(events.map((event) => event.venue))]

  const suggestions = query.trim()
    ? events.filter((event) =>
        `${event.name} ${event.venue} ${event.category}`
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
      )
    : []

  function submitSearch(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault()

    const filters: EventFilters = {}

    if (query.trim()) filters.name = query.trim()
    if (category) filters.category = category
    if (venue) filters.venue = venue

    if (priceRange) {
      const [minPrice, maxPrice] = priceRange.split('-')
      if (minPrice) filters.min_price = minPrice
      if (maxPrice) filters.max_price = maxPrice
    }

    if (fromDate) {
      filters.start_after = new Date(
        `${fromDate}T00:00:00`,
      ).toISOString()
    }

    if (toDate) {
      filters.start_before = new Date(
        `${toDate}T23:59:59`,
      ).toISOString()
    }

    if (query.trim()) {
      const updated = [
        query.trim(),
        ...recentSearches.filter(
          (item) => item.toLowerCase() !== query.trim().toLowerCase(),
        ),
      ].slice(0, 5)

      setRecentSearches(updated)
      localStorage.setItem('recent_event_searches', JSON.stringify(updated))
    }

    setOpen(false)
    onEventSearch?.(filters)
  }

  function clearSearch() {
    setQuery('')
    setCategory('')
    setVenue('')
    setPriceRange('')
    setFromDate('')
    setToDate('')
  }

  function selectSuggestion(event: TicketEvent) {
    setQuery(event.name)
    onEventSearch?.({
      name: event.name,
      ...(category && { category }),
      ...(venue && { venue }),
      ...(priceRange && {
        min_price: priceRange.split('-')[0] || undefined,
        max_price: priceRange.split('-')[1] || undefined,
      }),
    })
    setOpen(false)
  }

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium transition ${
      isActive ? 'text-rose-400' : 'text-white hover:text-rose-300'
    }`

  return (
    <>
      <header className="relative z-30 bg-[#1F2233] text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-4 px-4 py-4">
          <Link to="/events" className="flex shrink-0 items-center gap-2">
            <Ticket className="text-rose-400" aria-hidden="true" />
            <span className="text-lg font-bold">BookYourPass</span>
          </Link>

          {showEventSearch && (
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="order-3 flex w-full items-center gap-3 rounded-md border border-[#EEEEEE] bg-white px-4 py-3 text-left text-sm text-slate-500 lg:order-none lg:ml-8 lg:flex-1"
            >
              <Search size={19} className="shrink-0 text-slate-600" />
              <span className="truncate">
                {query || 'Search events, concerts, sports and activities'}
              </span>
            </button>
          )}

          <nav
            className="ml-auto flex items-center gap-4 sm:gap-6"
            aria-label="Main navigation"
          >
            <NavLink to="/events" className={linkClass}>
              Events
            </NavLink>
            <NavLink
              to={isAdmin ? '/admin/events' : '/bookings'}
              className={linkClass}
            >
              {isAdmin ? 'Manage Events' : 'My Bookings'}
            </NavLink>

            {user && (
              <div className="flex items-center gap-2 border-l border-white/20 pl-4">
                <span className="hidden text-sm font-medium text-white sm:inline">
                  {displayName}
                </span>
                {isAdmin && (
                  <span className="rounded-full border border-rose-400/40 bg-rose-500/20 px-2.5 py-0.5 text-xs font-semibold text-rose-300">
                    Admin
                  </span>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={logout}
              className="rounded-lg border border-white/30 px-4 py-2 text-sm font-medium transition hover:bg-white/10"
            >
              Log out
            </button>
          </nav>
        </div>
      </header>

      {showEventSearch && open && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-white"
          role="dialog"
          aria-modal="true"
          aria-label="Search events"
        >
          <div className="mx-auto max-w-5xl px-4 py-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900">
                Find your next event
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                Close
              </button>
            </div>

            <form onSubmit={submitSearch} className="mt-6">
              <div className="flex items-center gap-3 rounded-lg border border-slate-300 px-4 py-3 focus-within:border-indigo-500">
                <Search className="shrink-0 text-slate-500" />
                <input
                  autoFocus
                  type="search"
                  aria-label="Search events"
                  placeholder="Search by event name..."
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  className="min-w-0 flex-1 outline-none"
                />
                {query && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setQuery('')}
                    className="text-slate-500 hover:text-slate-900"
                  >
                    <X size={20} />
                  </button>
                )}
              </div>

              <section className="mt-6">
                <h3 className="mb-3 text-sm font-semibold text-slate-800">
                  Categories
                </h3>
                <div className="flex flex-wrap gap-2">
                  {categories.map((item) => (
                    <button
                      key={item.value || 'all'}
                      type="button"
                      onClick={() => setCategory(item.value)}
                      className={`rounded-full border px-4 py-2 text-sm transition ${
                        category === item.value
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-200 text-slate-700 hover:border-indigo-400'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </section>

              <section className="mt-6">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <SlidersHorizontal size={17} />
                  Refine your search
                </h3>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <label className="flex flex-col gap-2 text-sm font-medium text-slate-700">
                    Price range
                    <select
                      aria-label="Price range"
                      value={priceRange}
                      onChange={(event) => setPriceRange(event.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-3"
                    >
                      <option value="">Any price</option>
                      <option value="0-500">Under ₹500</option>
                      <option value="500-1000">₹500 – ₹1,000</option>
                      <option value="1000-2000">₹1,000 – ₹2,000</option>
                      <option value="2000-">Above ₹2,000</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-2 text-sm font-medium text-slate-700">
                    Location / Venue
                    <select
                      aria-label="Location"
                      value={venue}
                      onChange={(event) => setVenue(event.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-3"
                    >
                      <option value="">All locations</option>
                      {venues.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex flex-col gap-2 text-sm font-medium text-slate-700">
                      From date
                      <input
                        type="date"
                        aria-label="From date"
                        value={fromDate}
                        onChange={(event) => setFromDate(event.target.value)}
                        className="min-w-0 rounded-lg border border-slate-300 px-2 py-3"
                      />
                    </label>

                    <label className="flex flex-col gap-2 text-sm font-medium text-slate-700">
                      To date
                      <input
                        type="date"
                        aria-label="To date"
                        min={fromDate || undefined}
                        value={toDate}
                        onChange={(event) => setToDate(event.target.value)}
                        className="min-w-0 rounded-lg border border-slate-300 px-2 py-3"
                      />
                    </label>
                  </div>
                </div>
              </section>

              {query.trim() && (
                <section className="mt-8">
                  <h3 className="mb-3 font-semibold text-slate-900">
                    Matching events
                  </h3>

                  {suggestions.length ? (
                    <div className="divide-y divide-slate-100">
                      {suggestions.slice(0, 8).map((event) => (
                        <button
                          key={event.id}
                          type="button"
                          onClick={() => selectSuggestion(event)}
                          className="flex w-full items-center gap-4 rounded-lg px-3 py-4 text-left hover:bg-slate-50"
                        >
                          <span className="rounded-full bg-indigo-50 p-3 text-indigo-600">
                            <Ticket size={20} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-semibold text-slate-900">
                              {event.name}
                            </span>
                            <span className="mt-1 flex items-center gap-1 text-sm text-slate-500">
                              <MapPin size={14} />
                              {event.venue} · {event.category}
                            </span>
                          </span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">
                      No matching events found.
                    </p>
                  )}
                </section>
              )}

              {!query.trim() && recentSearches.length > 0 && (
                <section className="mt-8">
                  <h3 className="mb-3 font-semibold text-slate-900">
                    Recent searches
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {recentSearches.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setQuery(item)}
                        className="rounded-lg bg-slate-100 px-4 py-2 text-sm text-slate-700 hover:bg-indigo-50"
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </section>
              )}

              <div className="mt-8 flex flex-wrap justify-end gap-3 border-t border-slate-200 pt-5">
                <button
                  type="button"
                  onClick={clearSearch}
                  className="rounded-lg border border-slate-300 px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  Clear all
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-8 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Search events
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}

export default NavBar