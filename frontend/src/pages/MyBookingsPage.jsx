import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { extractErrorMessage } from "../api/axiosClient";
import { bookingsApi } from "../api/bookingsApi";
import LoadingSpinner from "../components/LoadingSpinner";
import StatusBanner from "../components/StatusBanner";
import { formatCurrency, formatEventDate, isPastEvent } from "../utils/formatters";

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await bookingsApi.listMine();
      setBookings(data);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load your bookings."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleCancel = async (bookingId) => {
    setCancellingId(bookingId);
    setError("");
    setSuccess("");
    try {
      const updated = await bookingsApi.cancel(bookingId);
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? updated : b)));
      setSuccess(`Booking #${bookingId} was cancelled and seats were restored.`);
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to cancel booking."));
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">My Bookings</h1>
          <p className="mt-1 text-sm text-slate-600">
            Review your ticket purchases and cancel eligible bookings before the event starts.
          </p>
        </div>
        <Link
          to="/events"
          className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Browse Events
        </Link>
      </div>

      <div className="mb-4 space-y-2">
        <StatusBanner type="error" message={error} onDismiss={() => setError("")} />
        <StatusBanner type="success" message={success} onDismiss={() => setSuccess("")} />
      </div>

      {loading ? (
        <LoadingSpinner label="Loading your bookings..." />
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center">
          <p className="text-base font-semibold text-slate-700">You have no bookings yet.</p>
          <Link
            to="/events"
            className="mt-3 inline-block text-sm font-semibold text-indigo-600 hover:underline"
          >
            Find an upcoming event to book
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const isConfirmed = booking.status === "CONFIRMED";
            const eventStarted = isPastEvent(booking.event?.event_datetime);
            const canCancel = isConfirmed && !eventStarted;

            return (
              <article
                key={booking.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        isConfirmed
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {booking.status}
                    </span>
                    <span className="font-mono text-xs text-slate-400">
                      Booking #{booking.id} • {booking.event?.event_code}
                    </span>
                  </div>

                  <h2 className="text-lg font-bold text-slate-900">{booking.event?.name}</h2>
                  <p className="text-sm text-slate-600">
                    {booking.event?.venue} • {formatEventDate(booking.event?.event_datetime)}
                  </p>
                  <p className="text-xs text-slate-500">
                    Booked on {formatEventDate(booking.booked_at)}
                  </p>
                </div>

                <div className="flex flex-col items-start gap-2 sm:items-end">
                  <p className="text-sm text-slate-600">
                    {booking.ticket_count} ticket(s) &times;{" "}
                    {formatCurrency(booking.price_per_ticket)}
                  </p>
                  <p className="text-xl font-bold text-slate-900">
                    {formatCurrency(booking.total_amount)}
                  </p>

                  {canCancel && (
                    <button
                      type="button"
                      disabled={cancellingId === booking.id}
                      onClick={() => handleCancel(booking.id)}
                      className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                    >
                      {cancellingId === booking.id ? "Cancelling..." : "Cancel Booking"}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
