import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { extractErrorMessage } from "../api/axiosClient";
import { eventsApi } from "../api/eventsApi";
import BookingModal from "../components/BookingModal";
import LoadingSpinner from "../components/LoadingSpinner";
import StatusBanner from "../components/StatusBanner";
import HomeFooter from "../components/homepage/HomeFooter";
import HomeHeader from "../components/homepage/HomeHeader";
import { useAuth } from "../context/AuthContext";
import { getCategoryTheme, VENUE_DEFAULT_IMAGE } from "../utils/eventMedia";
import {
  formatEventDate,
  formatINR,
  formatShortDate,
  isPastEvent,
} from "../utils/formatters";

const BOOKING_TERMS = [
  "Bookings require a minimum of 1 whole ticket and cannot exceed currently available seats.",
  "Ticket price is locked at the time of booking so confirmed order totals remain fixed.",
  "Confirmed bookings can only be cancelled by the booking owner before the event start time.",
  "Carry your OnShow digital booking confirmation for smooth entry at the venue.",
];

export default function EventDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated } = useAuth();

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState({ type: "", message: "" });
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [aboutExpanded, setAboutExpanded] = useState(false);
  const [termsExpanded, setTermsExpanded] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCity, setSelectedCity] = useState("New Delhi");
  const [language, setLanguage] = useState("EN");

  const fetchEventData = useCallback(async () => {
    return isAuthenticated ? eventsApi.getById(id) : eventsApi.getPublicById(id);
  }, [id, isAuthenticated]);

  const loadEvent = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchEventData();
      setEvent(data);
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to load event details."));
    } finally {
      setLoading(false);
    }
  }, [fetchEventData]);

  const refreshEvent = useCallback(async () => {
    try {
      const data = await fetchEventData();
      setEvent(data);
    } catch {
      // Keep current snapshot visible if silent refresh fails after booking.
    }
  }, [fetchEventData]);

  useEffect(() => {
    loadEvent();
  }, [loadEvent]);

  useEffect(() => {
    if (!loading && event && isAuthenticated && location.state?.openBooking) {
      const canBookNow = event.available_seats > 0 && !isPastEvent(event.event_datetime);
      if (canBookNow) {
        setShowBookingModal(true);
      }
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [loading, event, isAuthenticated, location.state, location.pathname, navigate]);

  const handleBookTickets = () => {
    if (!isAuthenticated) {
      navigate("/login", {
        state: { redirectTo: `/events/${id}`, openBooking: true },
      });
      return;
    }
    setShowBookingModal(true);
  };

  const handleWishlistClick = () => {
    setFeedback({
      type: "info",
      message:
        "Saved Events & Wishlist is not supported yet because the backend API does not provide wishlist persistence.",
    });
  };

  const handleShareClick = async () => {
    const shareUrl = window.location.href;
    const shareTitle = event?.name || "OnShow Event";
    const shareText = event?.venue ? `${shareTitle} at ${event.venue}` : shareTitle;

    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
        setFeedback({ type: "success", message: "Event shared." });
        return;
      }
    } catch (err) {
      if (err?.name === "AbortError") {
        return;
      }
    }

    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setFeedback({ type: "success", message: "Event link copied to clipboard." });
        return;
      }
    } catch {
      // Fall through to manual share notice.
    }

    setFeedback({ type: "info", message: `Share this link: ${shareUrl}` });
  };

  const headerProps = {
    searchQuery,
    onSearchChange: setSearchQuery,
    onSearchSubmit: (e) => {
      e.preventDefault();
      navigate("/", { state: { scrollTo: "explore-events" } });
    },
    selectedCity,
    onCityChange: (city) => {
      setSelectedCity(city);
      navigate("/", { state: { scrollTo: "explore-events" } });
    },
    language,
    onToggleLanguage: () => setLanguage((prev) => (prev === "EN" ? "HI" : "EN")),
    onExploreEvents: () => navigate("/", { state: { scrollTo: "explore-events" } }),
    onOpenCalendar: () => navigate("/", { state: { scrollTo: "calendar-section" } }),
    onFilterOffers: () => navigate("/", { state: { scrollTo: "explore-events" } }),
    onScrollCorporate: () => navigate("/", { state: { scrollTo: "why-onshow" } }),
    onScrollMobileApp: () => navigate("/", { state: { scrollTo: "mobile-app" } }),
  };

  const footerProps = {
    onSelectCategory: () => navigate("/", { state: { scrollTo: "explore-events" } }),
    onSelectCity: () => navigate("/", { state: { scrollTo: "explore-events" } }),
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white text-slate-900">
        <HomeHeader {...headerProps} />
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <LoadingSpinner label="Loading event details..." />
        </div>
        <HomeFooter {...footerProps} />
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="min-h-screen bg-white text-slate-900">
        <HomeHeader {...headerProps} />
        <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
          <StatusBanner type="error" message={error || "Event not found."} />
          <div className="mt-5 flex flex-wrap gap-4">
            <Link to="/" className="text-sm font-semibold text-violet-700 hover:underline">
              &larr; Back to Home
            </Link>
            <Link to="/events" className="text-sm font-semibold text-slate-600 hover:underline">
              Browse Upcoming Events
            </Link>
          </div>
        </div>
        <HomeFooter {...footerProps} />
      </div>
    );
  }

  const theme = getCategoryTheme(event.category);
  const soldOut = event.available_seats <= 0;
  const started = isPastEvent(event.event_datetime);
  const disabled = soldOut || started;
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.venue)}`;

  const hasCustomDescription = Boolean(event.description && event.description.trim());
  const rawDescription = hasCustomDescription
    ? event.description.trim()
    : `${event.name} is an upcoming ${theme.label} event hosted at ${event.venue} on ${formatEventDate(
        event.event_datetime
      )}.`;

  const descriptionPreview =
    hasCustomDescription && rawDescription.length > 150
      ? `${rawDescription.slice(0, 150).trim()}...`
      : rawDescription;

  const artists = Array.isArray(event.artists)
    ? event.artists.filter((artist) => Boolean(artist))
    : [];

  let availabilityText = `${event.available_seats} seats available`;
  let availabilityClass = "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (started) {
    availabilityText = "Event Already Started";
    availabilityClass = "bg-slate-100 text-slate-600 border-slate-200";
  } else if (soldOut) {
    availabilityText = "Sold Out";
    availabilityClass = "bg-rose-50 text-rose-700 border-rose-200";
  } else if (event.available_seats <= 20) {
    availabilityText = `Selling Fast! Only ${event.available_seats} seats left`;
    availabilityClass = "bg-amber-50 text-amber-800 border-amber-200";
  }

  let bookLabel = "Book Tickets";
  if (started) bookLabel = "Event Started";
  else if (soldOut) bookLabel = "Sold Out";

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <HomeHeader {...headerProps} />

      <div className="mx-auto max-w-6xl px-4 pb-10 pt-5 sm:px-6">
        {/* 2. Breadcrumb Navigation */}
        <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
          <Link to="/" className="font-medium hover:text-violet-700">
            Home
          </Link>
          <span aria-hidden="true">&rsaquo;</span>
          <Link to="/events" className="font-medium hover:text-violet-700">
            {theme.label}
          </Link>
          <span aria-hidden="true">&rsaquo;</span>
          <span className="truncate font-semibold text-slate-800">{event.name}</span>
        </nav>

        {/* 3. Full-Width Event Hero / Banner Image + 4. Category & Optional Rating */}
        <section className={`relative h-56 overflow-hidden rounded-2xl bg-gradient-to-br ${theme.bg} shadow-md sm:h-72 lg:h-88`}>
          <img
            src={theme.image}
            alt={`${event.name} banner`}
            className="h-full w-full object-cover"
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent" />

          <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-white sm:bottom-5 sm:left-6 sm:right-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-slate-950/70 px-3 py-1 backdrop-blur-xs">
                {theme.label}
              </span>
              {event.rating != null && (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-950/70 px-3 py-1 text-amber-300 backdrop-blur-xs">
                  <span aria-hidden="true">&#9733;</span>
                  <span>{event.rating}</span>
                  {event.reviews_count && (
                    <span className="text-white/90">({event.reviews_count} reviews)</span>
                  )}
                </span>
              )}
            </div>
            <span className="rounded-full bg-white/15 px-3 py-1 font-mono text-[11px] backdrop-blur-xs">
              {event.event_code}
            </span>
          </div>
        </section>

        {/* Main 2-Column Content + Right Sticky Booking Card */}
        <div className="mt-7 grid gap-8 lg:grid-cols-12">
          {/* Left Content Column */}
          <div className="space-y-7 lg:col-span-8">
            {/* 5. Event Title & 6. Date, Duration (if available), Venue & Starting Price */}
            <section>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                {event.name}
              </h1>

              <div className="mt-3 flex flex-wrap items-start gap-x-6 gap-y-2.5 text-xs text-slate-600 sm:text-sm">
                <div className="flex items-center gap-1.5 font-medium text-slate-800">
                  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-violet-700" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <path d="M16 2v4M8 2v4M3 10h18" />
                  </svg>
                  <span>
                    {formatEventDate(event.event_datetime)}
                    {event.duration ? ` • ${event.duration}` : ""}
                  </span>
                </div>

                <div className="flex items-start gap-1.5">
                  <svg viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0 text-violet-700" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10Z" />
                    <circle cx="12" cy="11" r="2.2" />
                  </svg>
                  <div>
                    <p className="font-medium text-slate-800">{event.venue}</p>
                    <a
                      href={mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-violet-700 hover:underline"
                    >
                      View on Map
                    </a>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 font-bold text-slate-900">
                  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-violet-700" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M3 9V7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a3 3 0 0 0 0 6v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a3 3 0 0 0 0-6Z" />
                  </svg>
                  <span>{formatINR(event.ticket_price)} onwards</span>
                </div>
              </div>
            </section>

            {/* 7. About Section with Expandable Read More */}
            <section className="border-t border-slate-100 pt-5">
              <h2 className="text-base font-bold text-slate-900 sm:text-lg">About</h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
                {aboutExpanded ? rawDescription : descriptionPreview}{" "}
                <button
                  type="button"
                  onClick={() => setAboutExpanded((prev) => !prev)}
                  className="font-semibold text-violet-700 hover:underline"
                >
                  {aboutExpanded ? "Read Less" : "Read More"}
                </button>
              </p>

              {aboutExpanded && (
                <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                  Event Code: <strong className="text-slate-800">{event.event_code}</strong> &bull;
                  Category: <strong className="text-slate-800">{theme.label}</strong> &bull;
                  Remaining Seats:{" "}
                  <strong className="text-slate-800">{event.available_seats}</strong>
                </div>
              )}
            </section>

            {/* 8. Artists Lineup (Shown ONLY when real artist data exists) */}
            {artists.length > 0 && (
              <section className="border-t border-slate-100 pt-5">
                <h2 className="text-base font-bold text-slate-900 sm:text-lg">Artists Lineup</h2>
                <div className="mt-4 flex flex-wrap gap-5">
                  {artists.map((artist, idx) => {
                    const artistName = typeof artist === "string" ? artist : artist.name;
                    const initials = (artistName || "A")
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((part) => part[0]?.toUpperCase() || "")
                      .join("");
                    return (
                      <div key={`${artistName}-${idx}`} className="flex w-20 flex-col items-center text-center">
                        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-violet-700 to-orange-500 text-sm font-bold text-white shadow-sm">
                          {initials}
                        </span>
                        <span className="mt-2 line-clamp-2 text-xs font-semibold text-slate-800">
                          {artistName}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* 9. Venue & Location with Map Link */}
            <section className="border-t border-slate-100 pt-5">
              <h2 className="mb-3 text-base font-bold text-slate-900 sm:text-lg">
                Venue &amp; Location
              </h2>
              <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center">
                <div className="relative flex h-28 w-full shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-violet-50 via-indigo-50 to-orange-50 sm:w-48">
                  <img
                    src={VENUE_DEFAULT_IMAGE}
                    alt={event.venue}
                    className="h-full w-full object-cover opacity-35"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                  <span className="absolute flex h-10 w-10 items-center justify-center rounded-full bg-[#f25c3b] text-white shadow-md">
                    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
                      <path d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5Z" />
                    </svg>
                  </span>
                </div>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <h3 className="text-sm font-bold text-slate-900 sm:text-base">{event.venue}</h3>
                  <p className="text-xs text-slate-500">
                    {event.venue} &bull;{" "}
                    <a
                      href={mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-violet-700 hover:underline"
                    >
                      View on Map
                    </a>
                  </p>
                  <div className="pt-1 text-xs text-slate-600">
                    <p className="font-semibold text-slate-700">Entry Information:</p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] text-slate-500">
                      <li>Valid OnShow booking confirmation required at venue check-in.</li>
                      <li>
                        Current live capacity:{" "}
                        {soldOut ? "Sold out (0 seats left)" : `${event.available_seats} seat(s) available`}.
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </section>

            {/* 10. Event Terms & Guidelines (Expandable Section) */}
            <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
              <button
                type="button"
                aria-expanded={termsExpanded}
                onClick={() => setTermsExpanded((prev) => !prev)}
                className="flex w-full items-center justify-between px-5 py-4 text-left"
              >
                <span className="text-sm font-bold text-slate-900 sm:text-base">
                  Event Terms &amp; Guidelines
                </span>
                <svg
                  viewBox="0 0 24 24"
                  className={`h-4 w-4 text-slate-500 transition-transform ${
                    termsExpanded ? "rotate-180" : ""
                  }`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>

              {termsExpanded && (
                <div className="border-t border-slate-100 px-5 py-4 text-xs text-slate-600">
                  <ul className="list-disc space-y-1.5 pl-4">
                    {BOOKING_TERMS.map((rule) => (
                      <li key={rule}>{rule}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          </div>

          {/* 11. Right-Side Sticky Booking Card */}
          <aside className="lg:col-span-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-md lg:sticky lg:top-28">
              <h2 className="text-base font-extrabold text-slate-900">{event.name}</h2>

              <div className="mt-2.5 space-y-1.5 text-xs text-slate-600">
                <p className="flex items-center gap-1.5">
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-slate-400" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10Z" />
                    <circle cx="12" cy="11" r="2.2" />
                  </svg>
                  <span className="truncate">{event.venue}</span>
                </p>
                <p className="flex items-center gap-1.5">
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-slate-400" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <path d="M16 2v4M8 2v4M3 10h18" />
                  </svg>
                  <span>{formatShortDate(event.event_datetime)}</span>
                </p>
              </div>

              <div className="mt-4 border-t border-slate-100 pt-4">
                <p className="text-[11px] font-medium text-slate-500">Starts at</p>
                <p className="text-xl font-extrabold text-slate-900">
                  {formatINR(event.ticket_price)}{" "}
                  <span className="text-xs font-medium text-slate-500">onwards</span>
                </p>
              </div>

              <button
                type="button"
                disabled={disabled}
                onClick={handleBookTickets}
                className="mt-4 flex w-full items-center justify-between rounded-xl bg-gradient-to-r from-[#5b21b6] via-[#6d28d9] to-[#7c3aed] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:opacity-95 disabled:cursor-not-allowed disabled:from-slate-300 disabled:via-slate-300 disabled:to-slate-300 disabled:text-slate-600"
              >
                <span className="flex-1 text-center">{bookLabel}</span>
                <span aria-hidden="true">&rarr;</span>
              </button>

              <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleWishlistClick}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-slate-500" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M12 21s-7-4.5-9.5-9A5.5 5.5 0 0 1 12 6.5 5.5 5.5 0 0 1 21.5 12C19 16.5 12 21 12 21Z" />
                  </svg>
                  <span>Add to Wishlist</span>
                </button>
                <button
                  type="button"
                  onClick={handleShareClick}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-slate-500" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <circle cx="18" cy="5" r="3" />
                    <circle cx="6" cy="12" r="3" />
                    <circle cx="18" cy="19" r="3" />
                    <path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />
                  </svg>
                  <span>Share</span>
                </button>
              </div>

              {feedback.message && (
                <div className="mt-3">
                  <StatusBanner
                    type={feedback.type || "info"}
                    message={feedback.message}
                    onDismiss={() => setFeedback({ type: "", message: "" })}
                  />
                </div>
              )}

              {/* Real Availability Indicator */}
              <div
                className={`mt-3 rounded-xl border px-3 py-2 text-center text-xs font-semibold ${availabilityClass}`}
              >
                {availabilityText}
              </div>

              {/* E-Ticket & Secure Booking Info */}
              <div className="mt-4 space-y-2 border-t border-slate-100 pt-3.5 text-xs text-slate-600">
                <p className="flex items-center gap-2">
                  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-slate-500" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M3 9V7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a3 3 0 0 0 0 6v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a3 3 0 0 0 0-6Z" />
                  </svg>
                  <span>E-Ticket instant delivery</span>
                </p>
                <p className="flex items-center gap-2">
                  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-slate-500" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <rect x="4" y="11" width="16" height="9" rx="2" />
                    <path d="M8 11V7a4 4 0 1 1 8 0v4" />
                  </svg>
                  <span>Safe &amp; secure booking</span>
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Exact Homepage Footer Reused */}
      <HomeFooter {...footerProps} />

      {showBookingModal && (
        <BookingModal
          event={event}
          onClose={() => setShowBookingModal(false)}
          onSuccess={refreshEvent}
        />
      )}
    </div>
  );
}
