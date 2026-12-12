import { Link } from "react-router-dom";
import { formatCurrency, formatEventDate, isPastEvent } from "../utils/formatters";

const CATEGORY_COLORS = {
  concert: "bg-purple-100 text-purple-800",
  conference: "bg-blue-100 text-blue-800",
  sports: "bg-emerald-100 text-emerald-800",
  theatre: "bg-amber-100 text-amber-800",
};

export default function EventCard({ event, onBook }) {
  const soldOut = event.available_seats <= 0;
  const started = isPastEvent(event.event_datetime);
  const disabled = soldOut || started;

  let buttonLabel = "Book";
  if (started) buttonLabel = "Event Started";
  else if (soldOut) buttonLabel = "Sold Out";

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
      <div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <span
            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
              CATEGORY_COLORS[event.category] || "bg-slate-100 text-slate-700"
            }`}
          >
            {event.category}
          </span>
          <span className="font-mono text-xs text-slate-400">{event.event_code}</span>
        </div>

        <h3 className="text-lg font-bold text-slate-900">{event.name}</h3>
        <p className="mt-1 text-sm text-slate-600">{event.venue}</p>
        <p className="mt-1 text-xs font-medium text-slate-500">{formatEventDate(event.event_datetime)}</p>
      </div>

      <div className="mt-5 border-t border-slate-100 pt-4">
        <div className="flex items-baseline justify-between">
          <span className="text-xl font-bold text-slate-900">{formatCurrency(event.ticket_price)}</span>
          <span
            className={`text-xs font-semibold ${
              soldOut ? "text-rose-600" : "text-emerald-700"
            }`}
          >
            {soldOut ? "0 seats left" : `${event.available_seats} seats left`}
          </span>
        </div>

        <div className="mt-4 flex items-center gap-2">
          <Link
            to={`/events/${event.id}`}
            className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Details
          </Link>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onBook(event)}
            className="flex-1 rounded-xl bg-indigo-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
          >
            {buttonLabel}
          </button>
        </div>
      </div>
    </article>
  );
}
