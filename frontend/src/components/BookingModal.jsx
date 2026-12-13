import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { extractErrorMessage } from "../api/axiosClient";
import { bookingsApi } from "../api/bookingsApi";
import { formatEventDate, formatINR } from "../utils/formatters";
import StatusBanner from "./StatusBanner";

export default function BookingModal({ event, onClose, onSuccess }) {
  const [ticketsInput, setTicketsInput] = useState("1");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState(null);
  const submitLockRef = useRef(false);

  if (!event) return null;

  const parsedTickets = Number(ticketsInput);
  const validQuantity =
    Number.isInteger(parsedTickets) &&
    parsedTickets >= 1 &&
    parsedTickets <= event.available_seats;
  const estimatedTotal = validQuantity ? parsedTickets * Number(event.ticket_price) : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitLockRef.current || submitting) {
      return;
    }
    setError("");

    if (!Number.isInteger(parsedTickets) || parsedTickets < 1) {
      setError("Please enter a whole number of at least 1 ticket.");
      return;
    }
    if (parsedTickets > event.available_seats) {
      setError(`Only ${event.available_seats} seat(s) are available.`);
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    try {
      const created = await bookingsApi.bookTickets(event.id, parsedTickets);
      setConfirmation(created);
      if (onSuccess) {
        await onSuccess(created);
      }
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to complete booking."));
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="bg-gradient-to-r from-[#5b21b6] via-[#7c3aed] to-[#f25c3b] px-6 py-4 text-white">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="booking-modal-title" className="text-lg font-extrabold">
                {confirmation ? "Booking Confirmed" : `Book Tickets — ${event.name}`}
              </h2>
              <p className="mt-0.5 text-xs text-white/90">
                {event.venue} &bull; {formatEventDate(event.event_datetime)}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-white/15 px-2.5 py-1 text-xs font-semibold text-white hover:bg-white/25"
            >
              Close
            </button>
          </div>
        </div>

        <div className="p-6">
          {confirmation ? (
            <div className="space-y-4">
              <StatusBanner
                type="success"
                message={`Booking #${confirmation.id} is ${confirmation.status}!`}
              />
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                {confirmation.booking_reference && (
                  <div className="flex justify-between">
                    <span>Booking ID</span>
                    <strong className="font-mono text-violet-700">
                      {confirmation.booking_reference}
                    </strong>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Tickets booked</span>
                  <strong className="text-slate-900">{confirmation.ticket_count}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Price per ticket</span>
                  <strong className="text-slate-900">
                    {formatINR(confirmation.price_per_ticket)}
                  </strong>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2 text-base">
                  <span>Total paid</span>
                  <strong className="text-violet-700">
                    {formatINR(confirmation.total_amount)}
                  </strong>
                </div>
              </div>

              <div className="flex gap-2.5">
                <Link
                  to={`/my-bookings?booking=${confirmation.id}`}
                  onClick={onClose}
                  className="flex-1 rounded-xl border border-violet-200 bg-violet-50 px-4 py-2.5 text-center text-sm font-bold text-violet-700 hover:bg-violet-100"
                >
                  View My Tickets
                </Link>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 rounded-xl bg-gradient-to-r from-[#5b21b6] via-[#6d28d9] to-[#7c3aed] px-4 py-2.5 text-sm font-bold text-white hover:opacity-95"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <StatusBanner type="error" message={error} onDismiss={() => setError("")} />

              <div className="flex justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700 sm:text-sm">
                <span>
                  Price per ticket: <strong>{formatINR(event.ticket_price)}</strong>
                </span>
                <span>
                  Available: <strong>{event.available_seats}</strong>
                </span>
              </div>

              <div>
                <label htmlFor="ticket-qty" className="block text-xs font-semibold text-slate-700 sm:text-sm">
                  Number of tickets
                </label>
                <input
                  id="ticket-qty"
                  type="number"
                  min={1}
                  max={event.available_seats}
                  step={1}
                  value={ticketsInput}
                  onChange={(e) => setTicketsInput(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-violet-600 focus:outline-none focus:ring-2 focus:ring-violet-200"
                  required
                />
              </div>

              <div className="flex items-center justify-between rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm">
                <span className="font-semibold text-violet-900">Estimated Total</span>
                <span className="text-lg font-extrabold text-violet-700">
                  {formatINR(estimatedTotal)}
                </span>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 rounded-xl bg-gradient-to-r from-[#5b21b6] via-[#6d28d9] to-[#7c3aed] px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-60"
                >
                  {submitting ? "Booking..." : "Confirm Booking"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
