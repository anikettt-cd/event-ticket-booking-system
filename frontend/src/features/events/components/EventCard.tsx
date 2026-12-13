import { CalendarDays, MapPin } from "lucide-react";
import { useState } from "react";
import type { TicketEvent } from "../../../lib/api";
import { priceFormat } from "../../../lib/format";
import fallbackImage from "../../../assets/concert.jpg";
import BookingDialog from "./BookingDialog";
import { useAuth } from "../../auth/context/AuthContext";

const dateFormat = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
});

function bookingLabel(event: TicketEvent, seatsLeft: number) {
  if (new Date(event.starts_at).getTime() <= Date.now()) return "Started";
  if (seatsLeft === 0) return "Sold out";
  return "Book";
}

function EventCard({ event }: { event: TicketEvent }) {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [isBooking, setIsBooking] = useState(false);
  const [booked, setBooked] = useState<{ from: TicketEvent; seats: number }>();

  // A freshly loaded event replaces the locally updated seat count.
  const seatsLeft = booked?.from === event ? booked.seats : event.available_seats;
  const label = bookingLabel(event, seatsLeft);

  function handleBooked(tickets: number) {
    setBooked({ from: event, seats: seatsLeft - tickets });
    setIsBooking(false);
  }

  return (
    <article className="flex flex-col rounded-xl border border-slate-200 bg-white">
      <div className="flex-1 p-5">
        <img
          src={event.image_url || fallbackImage}
          alt={event.name}
          className="h-52 w-full rounded-t-xl object-cover"
          loading="lazy"
        />

        <p className="text-sm font-medium text-rose-600 capitalize">
          {event.category}
        </p>

        <h2 className="mt-1 text-xl font-bold text-slate-900">
          {event.name}
        </h2>

        <p className="mt-3 flex items-center gap-2 text-sm text-slate-600">
          <CalendarDays size={16} aria-hidden="true" />
          {dateFormat.format(new Date(event.starts_at))}
        </p>

        <p className="mt-1 flex items-center gap-2 text-sm text-slate-600">
          <MapPin size={16} aria-hidden="true" />
          <span>{event.venue}</span>
        </p>

        {booked && (
          <p role="status" className="mt-3 text-sm font-medium text-green-700">
            Booking confirmed
          </p>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 border-t-2 border-dashed border-slate-200 p-5">
        <div>
          <p className="text-lg font-bold text-slate-900">
            {priceFormat.format(Number(event.ticket_price))}
          </p>
          <p className="text-xs text-slate-500">
            {`${seatsLeft} seats left`}
          </p>
        </div>

        {!isAdmin && (
          <button
            type="button"
            disabled={label !== "Book"}
            onClick={() => setIsBooking(true)}
            className="rounded-lg bg-rose-600 px-5 py-2 font-semibold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {label}
          </button>
        )}
      </div>

      {!isAdmin && isBooking && (
        <BookingDialog
          event={event}
          seatsLeft={seatsLeft}
          onClose={() => setIsBooking(false)}
          onBooked={handleBooked}
        />
      )}
    </article>
  );
}

export default EventCard;