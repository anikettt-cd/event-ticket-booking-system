
import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, MapPin } from 'lucide-react'
import type { TicketEvent } from '../../../lib/api'
import banner1 from '../../../assets/banner1.png'
import banner2 from '../../../assets/banner2.png'
import banner3 from '../../../assets/banner3.png'
import banner4 from '../../../assets/banner4.png'

const banners = [banner1, banner2, banner3, banner4]

const dateFormat = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

interface FeaturedEventsSliderProps {
  events: TicketEvent[]
}

function FeaturedEventsSlider({ events }: FeaturedEventsSliderProps) {
  const [activeIndex, setActiveIndex] = useState(0)
  const featuredEvents = events.slice(0, banners.length)

  useEffect(() => {
    setActiveIndex(0)
  }, [events])

  useEffect(() => {
    if (featuredEvents.length < 2) return

    const interval = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % featuredEvents.length)
    }, 5000)

    return () => window.clearInterval(interval)
  }, [featuredEvents.length])

  if (featuredEvents.length === 0) return null

  const event = featuredEvents[activeIndex]

  function showPrevious() {
    setActiveIndex((current) =>
      (current - 1 + featuredEvents.length) % featuredEvents.length,
    )
  }

  function showNext() {
    setActiveIndex((current) => (current + 1) % featuredEvents.length)
  }

  return (
    <section
      aria-label="Featured events"
      className="mx-auto max-w-7xl px-4 pt-6"
    >
      <div className="relative h-64 overflow-hidden rounded-2xl bg-slate-900 sm:h-80 lg:h-[420px]">
        <img
          src={banners[activeIndex]}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />

        <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/35 to-transparent" />

        <div className="absolute inset-x-0 bottom-0 p-6 text-white sm:p-10">
          <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-rose-300">
            Featured Event · {event.category}
          </p>

          <h2 className="max-w-2xl text-2xl font-bold sm:text-4xl lg:text-5xl">
            {event.name}
          </h2>

          <p className="mt-3 flex items-center gap-2 text-sm text-white/90 sm:text-base">
            <MapPin size={18} aria-hidden="true" />
            {event.venue}
          </p>

          <p className="mt-2 text-sm text-white/80 sm:text-base">
            {dateFormat.format(new Date(event.starts_at))}
          </p>
        </div>

        {featuredEvents.length > 1 && (
          <>
            <button
              type="button"
              onClick={showPrevious}
              aria-label="Previous slide"
              className="absolute left-3 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white transition hover:bg-black/70 sm:left-5 sm:size-12"
            >
              <ChevronLeft size={24} />
            </button>

            <button
              type="button"
              onClick={showNext}
              aria-label="Next slide"
              className="absolute right-3 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white transition hover:bg-black/70 sm:right-5 sm:size-12"
            >
              <ChevronRight size={24} />
            </button>
          </>
        )}
      </div>

      {featuredEvents.length > 1 && (
        <div className="mt-4 flex justify-center gap-2">
          {featuredEvents.map((featuredEvent, index) => (
            <button
              key={featuredEvent.id}
              type="button"
              aria-label={`Go to slide ${index + 1}`}
              aria-pressed={activeIndex === index}
              onClick={() => setActiveIndex(index)}
              className={`h-2.5 rounded-full transition-all ${
                activeIndex === index
                  ? 'w-8 bg-rose-600'
                  : 'w-2.5 bg-slate-300 hover:bg-slate-400'
              }`}
            />
          ))}
        </div>
      )}
    </section>
  )
}

export default FeaturedEventsSlider
