import { useEffect, useState } from "react";
import { cancelBooking, getMyBookings, type Booking } from "../../../lib/api";
import { priceFormat } from "../../../lib/format";
import NavBar from "../../events/components/NavBar";

function MyBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  async function loadBookings() {
    try {
      setError("");
      const result = await getMyBookings();
      setBookings(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load bookings");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadBookings();
  }, []);


  async function handleCancel(bookingId: string) {
    if (!window.confirm("Are you sure you want to cancel this booking?")) return;
    try {
      setCancellingId(bookingId);
      const updated = await cancelBooking(bookingId);
      setBookings((current) =>
        current.map((booking) =>
          booking.id === bookingId ? updated : booking,
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cancellation failed");
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <NavBar />
      <main className="mx-auto max-w-6xl px-4 py-10">
        <h1 className="text-3xl font-bold text-slate-900">My Bookings</h1>
        <p className="mt-2 text-slate-600">Manage your event tickets.</p>

        {loading && <p className="mt-8">Loading bookings...</p>}
        {error && (
          <p role="alert" className="mt-6 text-red-600">
            {error}
          </p>
        )}

        {!loading && !error && bookings.length === 0 && (
          <p className="mt-8 rounded-xl bg-white p-8 text-center text-slate-600">
            You haven't booked any events yet.
          </p>
        )}

        <div className="mt-8 grid gap-5">
          {bookings.map((booking) => (
            <article
              key={booking.id}
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-semibold text-slate-900">
                    Booking #{booking.id.slice(0, 8)}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {booking.tickets} tickets
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    Booked on{" "}
                    {new Date(booking.created_at).toLocaleDateString("en-IN")}
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-sm font-medium capitalize ${
                    booking.status === "confirmed"
                      ? "bg-green-100 text-green-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {booking.status}
                </span>
              </div>

              <div className="mt-5 flex flex-wrap justify-between gap-4 text-sm">
                <p>
                  Ticket price:{" "}
                  {priceFormat.format(Number(booking.ticket_price_at_booking))}
                </p>
                <p className="font-semibold">
                  Total: {priceFormat.format(Number(booking.total_price))}
                </p>
              </div>

              {booking.status === "confirmed" && (
                <button
                  type="button"
                  disabled={cancellingId === booking.id}
                  onClick={() => void handleCancel(booking.id)}
                  className="mt-5 rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  {cancellingId === booking.id
                    ? "Cancelling..."
                    : "Cancel booking"}
                </button>
              )}
            </article>
          ))}
        </div>
      </main>
    </div>
  );
}

export default MyBookingsPage;
