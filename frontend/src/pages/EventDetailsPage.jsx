import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { extractErrorMessage } from "../api/axiosClient";
import { eventsApi } from "../api/eventsApi";
import BookingModal from "../components/BookingModal";
import LoadingSpinner from "../components/LoadingSpinner";
import StatusBanner from "../components/StatusBanner";
import { useAuth } from "../context/AuthContext";
import { formatCurrency, formatEventDate, isPastEvent } from "../utils/formatters";

export default function EventDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showBookingModal, setShowBookingModal] = useState(false);

  const loadEvent = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = isAuthenticated
        ? await eventsApi.getById(id)
        : await eventsApi.getPublicById(id);
      setEvent(data);
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to load event details."));
    } finally {
      setLoading(false);
    }
  }, [id, isAuthenticated]);

  useEffect(() => {
    loadEvent();
  }, [loadEvent]);

  if (loading) {
    return <LoadingSpinner label="Loading event details..." />;
  }

  if (error || !event) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-10">
        <StatusBanner type="error" message={error || "Event not found."} />
        <Link to="/events" className="mt-4 inline-block text-sm font-semibold text-indigo-600 hover:underline">
          Back to Upcoming Events
        </Link>
      </section>
    );
  }

  const soldOut = event.available_seats <= 0;
  const started = isPastEvent(event.event_datetime);
  const disabled = soldOut || started;

  return (
    <section className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Link to="/events" className="text-sm font-semibold text-indigo-600 hover:underline">
        &larr; Back to Events
      </Link>

      <div className="mt-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold capitalize text-indigo-800">
            {event.category}
          </span>
          <span className="font-mono text-xs text-slate-500">Code: {event.event_code}</span>
        </div>

        <h1 className="mt-4 text-3xl font-extrabold text-slate-900">{event.name}</h1>
        <p className="mt-2 text-base text-slate-600">{event.venue}</p>
        <p className="mt-1 text-sm font-medium text-slate-500">{formatEventDate(event.event_datetime)}</p>

        <div className="mt-6 grid gap-4 rounded-2xl bg-slate-50 p-5 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase text-slate-500">Ticket Price</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{formatCurrency(event.ticket_price)}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase text-slate-500">Availability</p>
            <p className={`mt-1 text-2xl font-bold ${soldOut ? "text-rose-600" : "text-emerald-700"}`}>
              {soldOut ? "Sold Out" : `${event.available_seats} seats`}
            </p>
          </div>
        </div>

        <div className="mt-6">
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              if (!isAuthenticated) {
                navigate("/login");
                return;
              }
              setShowBookingModal(true);
            }}
            className="w-full rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600 sm:w-auto"
          >
            {started ? "Event Started" : soldOut ? "Sold Out" : "Book Tickets"}
          </button>
        </div>
      </div>

      {showBookingModal && (
        <BookingModal
          event={event}
          onClose={() => setShowBookingModal(false)}
          onSuccess={loadEvent}
        />
      )}
    </section>
  );
}
