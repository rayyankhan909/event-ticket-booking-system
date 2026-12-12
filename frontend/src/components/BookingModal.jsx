import { useState } from "react";
import { extractErrorMessage } from "../api/axiosClient";
import { bookingsApi } from "../api/bookingsApi";
import { formatCurrency, formatEventDate } from "../utils/formatters";
import StatusBanner from "./StatusBanner";

export default function BookingModal({ event, onClose, onSuccess }) {
  const [ticketsInput, setTicketsInput] = useState("1");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState(null);

  if (!event) return null;

  const parsedTickets = Number(ticketsInput);
  const validQuantity =
    Number.isInteger(parsedTickets) &&
    parsedTickets >= 1 &&
    parsedTickets <= event.available_seats;
  const estimatedTotal = validQuantity ? parsedTickets * Number(event.ticket_price) : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!Number.isInteger(parsedTickets) || parsedTickets < 1) {
      setError("Please enter a whole number of at least 1 ticket.");
      return;
    }
    if (parsedTickets > event.available_seats) {
      setError(`Only ${event.available_seats} seat(s) are available.`);
      return;
    }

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
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="booking-modal-title" className="text-xl font-bold text-slate-900">
              {confirmation ? "Booking Confirmed" : `Book Tickets — ${event.name}`}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {event.venue} • {formatEventDate(event.event_datetime)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-sm font-medium text-slate-500 hover:bg-slate-100"
          >
            Close
          </button>
        </div>

        {confirmation ? (
          <div className="mt-5 space-y-4">
            <StatusBanner
              type="success"
              message={`Booking #${confirmation.id} is ${confirmation.status}!`}
            />
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700 space-y-1.5">
              <div className="flex justify-between">
                <span>Tickets booked</span>
                <strong className="text-slate-900">{confirmation.ticket_count}</strong>
              </div>
              <div className="flex justify-between">
                <span>Price per ticket</span>
                <strong className="text-slate-900">
                  {formatCurrency(confirmation.price_per_ticket)}
                </strong>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base">
                <span>Total paid</span>
                <strong className="text-indigo-700">
                  {formatCurrency(confirmation.total_amount)}
                </strong>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <StatusBanner type="error" message={error} onDismiss={() => setError("")} />

            <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700 flex justify-between">
              <span>Price per ticket: <strong>{formatCurrency(event.ticket_price)}</strong></span>
              <span>Available: <strong>{event.available_seats}</strong></span>
            </div>

            <div>
              <label htmlFor="ticket-qty" className="block text-sm font-medium text-slate-700">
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
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                required
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm">
              <span className="font-medium text-indigo-900">Estimated Total</span>
              <span className="text-lg font-bold text-indigo-700">
                {formatCurrency(estimatedTotal)}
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
                className="flex-1 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {submitting ? "Booking..." : "Confirm Booking"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
