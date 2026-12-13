import { Link } from "react-router-dom";
import { applyImageFallback, getCategoryTheme, resolveEventImageUrl } from "../../utils/eventMedia";
import { CATEGORY_BADGE_STYLES, formatCardDateRange } from "../../utils/exploreFilters";
import { formatINR, isPastEvent } from "../../utils/formatters";

export default function ExploreEventCard({ event, viewMode = "grid", onBook }) {
  const theme = getCategoryTheme(event.category);
  const badgeStyle = CATEGORY_BADGE_STYLES[event.category] || "bg-violet-100 text-violet-700";
  const bannerSrc = resolveEventImageUrl(event.banner_image, event.category);

  const soldOut = Number(event.available_seats ?? 0) <= 0;
  const started = isPastEvent(event.event_datetime);
  const disabled = soldOut || started;

  let buttonText = "Book Now";
  if (started) buttonText = "Event Started";
  else if (soldOut) buttonText = "Sold Out";

  const priceNum = Number(event.ticket_price ?? 0);
  const locationText =
    event.city && !event.venue?.toLowerCase().includes(event.city.toLowerCase())
      ? `${event.venue}, ${event.city}`
      : event.venue;
  const dateText = formatCardDateRange(event.event_datetime, event.end_datetime);
  const isList = viewMode === "list";

  return (
    <article
      className={`group flex overflow-hidden rounded-xl border border-slate-200 bg-white p-3 shadow-xs transition hover:border-violet-200 hover:shadow-md ${
        isList ? "flex-col gap-4 sm:flex-row sm:items-stretch" : "flex-col gap-3 sm:flex-row"
      }`}
    >
      <Link
        to={`/events/${event.id}`}
        className={`relative shrink-0 overflow-hidden rounded-lg bg-gradient-to-br ${theme.bg} ${
          isList ? "h-40 w-full sm:h-36 sm:w-56" : "h-36 w-full sm:h-32 sm:w-36 md:w-40"
        }`}
      >
        <img
          src={bannerSrc}
          alt={event.name}
          className="h-full w-full object-cover transition duration-300 ease-out group-hover:scale-105"
          onError={(e) => applyImageFallback(e, event.category)}
        />
      </Link>

      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2.5">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${badgeStyle}`}
            >
              {theme.label}
            </span>

            {event.rating != null && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
                <span className="text-amber-400" aria-hidden="true">
                  &#9733;
                </span>
                <span>{event.rating}</span>
                {event.reviews_count && (
                  <span className="font-normal text-slate-400">({event.reviews_count})</span>
                )}
              </span>
            )}
          </div>

          <Link to={`/events/${event.id}`} className="mt-1.5 block hover:text-violet-700">
            <h3 className="line-clamp-1 text-sm font-bold text-slate-900 sm:text-[15px]">
              {event.name}
            </h3>
          </Link>

          <div className="mt-1.5 space-y-1 text-xs text-slate-500">
            <p className="flex items-center gap-1.5">
              <svg
                viewBox="0 0 20 20"
                className="h-3.5 w-3.5 shrink-0 text-slate-400"
                fill="currentColor"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M10 2a6 6 0 0 0-6 6c0 4.5 6 10 6 10s6-5.5 6-10a6 6 0 0 0-6-6Zm0 8a2 2 0 1 1 0-4 2 2 0 0 1 0 4Z"
                  clipRule="evenodd"
                />
              </svg>
              <span className="truncate">{locationText}</span>
            </p>
            <p className="flex items-center gap-1.5">
              <svg
                viewBox="0 0 20 20"
                className="h-3.5 w-3.5 shrink-0 text-slate-400"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                aria-hidden="true"
              >
                <circle cx="10" cy="10" r="7" />
                <path d="M10 6v4l2.5 1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>{dateText}</span>
            </p>
          </div>

          {isList && event.description && (
            <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">
              {event.description}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="text-xs text-slate-500">
            {priceNum === 0 ? (
              <span className="text-sm font-bold text-slate-900">Free</span>
            ) : (
              <>
                <span className="text-sm font-bold text-slate-900">
                  {formatINR(event.ticket_price)}
                </span>{" "}
                <span>onwards</span>
              </>
            )}
          </div>

          <button
            type="button"
            disabled={disabled}
            onClick={() => onBook(event)}
            className="rounded-lg bg-violet-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
          >
            {buttonText}
          </button>
        </div>
      </div>
    </article>
  );
}
