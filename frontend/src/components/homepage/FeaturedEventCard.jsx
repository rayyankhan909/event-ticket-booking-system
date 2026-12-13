import { Link } from "react-router-dom";
import { applyImageFallback, getCategoryTheme, resolveEventImageUrl } from "../../utils/eventMedia";
import { formatINR, formatShortDate, isPastEvent } from "../../utils/formatters";

export default function FeaturedEventCard({ event, onBook }) {
  const theme = getCategoryTheme(event.category);
  const bannerSrc = resolveEventImageUrl(event.banner_image, event.category);
  const soldOut = event.available_seats <= 0;
  const started = isPastEvent(event.event_datetime);
  const disabled = soldOut || started;

  let buttonText = "Book Now";
  if (started) buttonText = "Event Started";
  else if (soldOut) buttonText = "Sold Out";

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md">
      <Link
        to={`/events/${event.id}`}
        className={`relative block h-36 overflow-hidden bg-gradient-to-br ${theme.bg}`}
      >
        <img
          src={bannerSrc}
          alt={event.name}
          className="absolute inset-0 h-full w-full object-cover transition duration-300 ease-out group-hover:scale-105"
          onError={(e) => applyImageFallback(e, event.category)}
        />
        <div className="relative z-10 flex h-full w-full items-end p-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-white/85">
            {event.event_code}
          </span>
        </div>

        <span className="absolute left-2.5 top-2.5 z-10 rounded-full bg-slate-950/75 px-2.5 py-0.5 text-[10px] font-semibold capitalize text-white backdrop-blur-xs">
          {theme.label}
        </span>
        <span className="absolute right-2.5 top-2.5 z-10 rounded-full bg-slate-950/75 px-2 py-0.5 text-[10px] font-semibold text-amber-300 backdrop-blur-xs">
          &#9733; {event.available_seats} seats
        </span>
      </Link>

      <div className="flex flex-1 flex-col justify-between p-3.5">
        <div>
          <Link to={`/events/${event.id}`} className="hover:text-violet-700">
            <h3 className="line-clamp-1 text-sm font-bold text-slate-900">{event.name}</h3>
          </Link>
          <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">{event.venue}</p>
          <p className="mt-0.5 text-[11px] font-medium text-slate-500">
            {formatShortDate(event.event_datetime)}
          </p>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 pt-2">
          <div className="text-xs text-slate-600">
            <span className="text-sm font-extrabold text-slate-900">
              {formatINR(event.ticket_price)}
            </span>{" "}
            <span className="text-[11px] text-slate-500">onwards</span>
          </div>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onBook(event)}
            className="rounded-lg bg-violet-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
          >
            {buttonText}
          </button>
        </div>
      </div>
    </article>
  );
}
