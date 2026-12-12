import { useEffect, useState } from "react";
import { toDatetimeLocalValue } from "../utils/formatters";
import StatusBanner from "./StatusBanner";

const EMPTY_FORM = {
  event_code: "",
  name: "",
  venue: "",
  category: "concert",
  event_datetime: "",
  ticket_price: "",
  available_seats: "",
};

export default function AdminEventForm({ initialEvent = null, onSubmit, onCancel, submitting }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [validationError, setValidationError] = useState("");

  useEffect(() => {
    if (initialEvent) {
      setForm({
        event_code: initialEvent.event_code || "",
        name: initialEvent.name || "",
        venue: initialEvent.venue || "",
        category: initialEvent.category || "concert",
        event_datetime: toDatetimeLocalValue(initialEvent.event_datetime),
        ticket_price: String(initialEvent.ticket_price ?? ""),
        available_seats: String(initialEvent.available_seats ?? ""),
      });
    } else {
      setForm(EMPTY_FORM);
    }
  }, [initialEvent]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setValidationError("");

    const seats = Number(form.available_seats);
    const price = Number(form.ticket_price);
    if (!Number.isInteger(seats) || seats < 0) {
      setValidationError("Available seats must be a whole number of 0 or more.");
      return;
    }
    if (Number.isNaN(price) || price < 0) {
      setValidationError("Ticket price must be 0 or greater.");
      return;
    }
    if (!form.event_datetime) {
      setValidationError("Please choose an event date and time.");
      return;
    }

    await onSubmit({
      event_code: form.event_code.trim(),
      name: form.name.trim(),
      venue: form.venue.trim(),
      category: form.category,
      event_datetime: new Date(form.event_datetime).toISOString(),
      ticket_price: price.toFixed(2),
      available_seats: seats,
    });

    if (!initialEvent) {
      setForm(EMPTY_FORM);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <StatusBanner
        type="error"
        message={validationError}
        onDismiss={() => setValidationError("")}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="event_code" className="block text-sm font-medium text-slate-700">
            Event Code
          </label>
          <input
            id="event_code"
            name="event_code"
            value={form.event_code}
            onChange={handleChange}
            placeholder="CONC-2026"
            required
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="category" className="block text-sm font-medium text-slate-700">
            Category
          </label>
          <select
            id="category"
            name="category"
            value={form.category}
            onChange={handleChange}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="concert">Concert</option>
            <option value="conference">Conference</option>
            <option value="sports">Sports</option>
            <option value="theatre">Theatre</option>
          </select>
        </div>

        <div>
          <label htmlFor="name" className="block text-sm font-medium text-slate-700">
            Event Name
          </label>
          <input
            id="name"
            name="name"
            value={form.name}
            onChange={handleChange}
            placeholder="Summer Jazz Festival"
            required
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="venue" className="block text-sm font-medium text-slate-700">
            Venue
          </label>
          <input
            id="venue"
            name="venue"
            value={form.venue}
            onChange={handleChange}
            placeholder="City Concert Hall"
            required
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="event_datetime" className="block text-sm font-medium text-slate-700">
            Date & Time
          </label>
          <input
            id="event_datetime"
            name="event_datetime"
            type="datetime-local"
            value={form.event_datetime}
            onChange={handleChange}
            required
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="ticket_price" className="block text-sm font-medium text-slate-700">
              Price ($)
            </label>
            <input
              id="ticket_price"
              name="ticket_price"
              type="number"
              min="0"
              step="0.01"
              value={form.ticket_price}
              onChange={handleChange}
              placeholder="49.99"
              required
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="available_seats" className="block text-sm font-medium text-slate-700">
              Seats
            </label>
            <input
              id="available_seats"
              name="available_seats"
              type="number"
              min="0"
              step="1"
              value={form.available_seats}
              onChange={handleChange}
              placeholder="100"
              required
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>
      </div>

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={submitting}
          className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {submitting ? "Saving..." : initialEvent ? "Update Event" : "Create Event"}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel Edit
          </button>
        )}
      </div>
    </form>
  );
}
