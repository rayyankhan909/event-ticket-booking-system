import { Link } from "react-router-dom";
import { getCategoryTheme } from "../../utils/eventMedia";
import { formatINR, formatShortDate } from "../../utils/formatters";

export default function CompactEventCard({ event, showPrice = false }) {
  const theme = getCategoryTheme(event.category);

  return (
    <Link
      to={`/events/${event.id}`}
      className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm transition hover:border-violet-300 hover:shadow-md"
    >
      <div
        className={`relative flex h-16 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br ${theme.bg} text-[10px] font-bold uppercase text-white/90`}
      >
        <img
          src={theme.image}
          alt={event.name}
          className="absolute inset-0 h-full w-full object-cover"
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />
        <span className="relative z-10 px-1 text-center leading-tight">{event.category}</span>
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="truncate text-xs font-bold text-slate-900 sm:text-sm">{event.name}</h3>
        <p className="mt-0.5 truncate text-[11px] text-slate-500">{event.venue}</p>
        <div className="mt-1 flex items-center justify-between gap-2 text-[11px] font-medium text-slate-600">
          <span>{formatShortDate(event.event_datetime)}</span>
          {showPrice && (
            <span className="font-bold text-slate-900">{formatINR(event.ticket_price)} onwards</span>
          )}
        </div>
      </div>
    </Link>
  );
}
