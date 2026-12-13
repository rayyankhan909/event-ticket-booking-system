import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { extractErrorMessage } from "../api/axiosClient";
import { eventsApi } from "../api/eventsApi";
import LoadingSpinner from "../components/LoadingSpinner";
import StatusBanner from "../components/StatusBanner";
import HomeFooter from "../components/homepage/HomeFooter";
import HomeHeader from "../components/homepage/HomeHeader";
import { applyImageFallback, getCategoryTheme, resolveEventImageUrl } from "../utils/eventMedia";
import { formatEventDate, formatINR } from "../utils/formatters";

export default function HostedEventsPage() {
  const navigate = useNavigate();
  const location = useLocation();

  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [createdBanner, setCreatedBanner] = useState(location.state?.createdMessage || "");

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCity, setSelectedCity] = useState("New Delhi");
  const [language, setLanguage] = useState("EN");

  const loadHostedEvents = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await eventsApi.listHostedMine();
      setEvents(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to load your hosted events."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHostedEvents();
  }, [loadHostedEvents]);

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

  return (
    <div className="flex min-h-screen flex-col bg-[#fafafc] text-slate-900">
      <HomeHeader {...headerProps} />

      <div className="mx-auto w-full max-w-6xl flex-1 px-4 pb-12 pt-5 sm:px-6">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
          <Link to="/" className="font-medium hover:text-violet-700">
            Home
          </Link>
          <span aria-hidden="true">&rsaquo;</span>
          <span className="font-semibold text-slate-800">My Hosted Events</span>
        </nav>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              My Hosted Events
            </h1>
            <p className="mt-1 text-xs text-slate-500 sm:text-sm">
              Track events you created, seat inventory, and real-time ticket sales
            </p>
          </div>

          <Link
            to="/list-event"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#6d17ff] via-[#a832db] to-[#ff6136] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:opacity-95 sm:text-sm"
          >
            <span>+ Host Your Event</span>
          </Link>
        </div>

        <div className="mt-4 space-y-2">
          <StatusBanner
            type="success"
            message={createdBanner}
            onDismiss={() => setCreatedBanner("")}
          />
          <StatusBanner type="error" message={error} onDismiss={() => setError("")} />
        </div>

        {loading ? (
          <div className="mt-8">
            <LoadingSpinner label="Loading your hosted events..." />
          </div>
        ) : events.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center shadow-2xs">
            <h2 className="text-lg font-bold text-slate-900">
              You haven&apos;t hosted any events yet.
            </h2>
            <p className="mx-auto mt-1 max-w-md text-xs text-slate-500 sm:text-sm">
              Publish concerts, workshops, comedy nights, or sports matches directly on OnShow.
            </p>
            <Link
              to="/list-event"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#f25c3b] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#e04c2c]"
            >
              Host Your Event &rarr;
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            {events.map((event) => {
              const theme = getCategoryTheme(event.category);
              const imageUrl = resolveEventImageUrl(event.banner_image, event.category);
              const totalSeats = event.total_seats ?? event.available_seats;
              return (
                <article
                  key={event.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className={`relative h-40 bg-gradient-to-br ${theme.bg}`}>
                    <img
                      src={imageUrl}
                      alt={event.name}
                      className="h-full w-full object-cover"
                      onError={(e) => applyImageFallback(e, event.category)}
                    />
                    <div className="absolute left-3 top-3 flex gap-2">
                      <span className="rounded-full bg-slate-950/75 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                        {theme.label}
                      </span>
                      <span className="rounded-full bg-white/90 px-2.5 py-0.5 font-mono text-[11px] font-bold text-slate-800">
                        {event.event_code}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="text-base font-extrabold text-slate-900">{event.name}</h2>
                        <span className="shrink-0 text-sm font-bold text-violet-700">
                          {formatINR(event.ticket_price)}
                        </span>
                      </div>

                      <p className="mt-1 text-xs text-slate-500">
                        {event.venue} &bull; {formatEventDate(event.event_datetime)}
                      </p>

                      {event.description && (
                        <p className="mt-2 line-clamp-2 text-xs text-slate-600">{event.description}</p>
                      )}

                      <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3 text-center">
                        <div>
                          <p className="text-[10px] font-semibold uppercase text-slate-500">
                            Capacity
                          </p>
                          <p className="mt-0.5 text-xs font-bold text-slate-900">
                            {event.available_seats} / {totalSeats} seats left
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase text-slate-500">
                            Sales
                          </p>
                          <p className="mt-0.5 text-xs font-bold text-slate-900">
                            {event.tickets_sold} tickets sold
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase text-slate-500">
                            Revenue
                          </p>
                          <p className="mt-0.5 text-xs font-bold text-emerald-700">
                            {formatINR(event.total_revenue)}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2.5 border-t border-slate-100 pt-3.5">
                      <Link
                        to={`/hosted-events/${event.id}`}
                        className="flex-1 rounded-xl bg-violet-700 px-3.5 py-2 text-center text-xs font-semibold text-white hover:bg-violet-800"
                      >
                        View Sales &amp; Manage
                      </Link>
                      <Link
                        to={`/events/${event.id}`}
                        className="rounded-xl border border-slate-200 px-3.5 py-2 text-center text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        View Public Page
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <HomeFooter {...footerProps} />
    </div>
  );
}
