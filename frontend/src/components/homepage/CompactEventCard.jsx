import { Link } from "react-router-dom";
import { applyImageFallback, getCategoryTheme, resolveEventImageUrl } from "../../utils/eventMedia";
import { formatINR, formatShortDate } from "../../utils/formatters";

export default function CompactEventCard({ event, showPrice = false }) {
  const theme = getCategoryTheme(event.category);
  const bannerSrc = resolveEventImageUrl(event.banner_image, event.category);

  return (
    <Link
      to={`/events/${event.id}`}
      className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm transition duration-200 ease-out hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-md"
    >
      <div
        className={`relative flex h-16 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br ${theme.bg} text-[10px] font-bold uppercase text-white/90`}
      >
        <img
          src={bannerSrc}
          alt={event.name}
          className="absolute inset-0 z-10 h-full w-full object-cover transition duration-300 ease-out group-hover:scale-105"
          onError={(e) => applyImageFallback(e, event.category)}
        />
        <span className="relative z-0 px-1 text-center leading-tight">{event.category}</span>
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
