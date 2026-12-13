import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { extractErrorMessage } from "../api/axiosClient";
import { eventsApi } from "../api/eventsApi";
import BookingModal from "../components/BookingModal";
import LoadingSpinner from "../components/LoadingSpinner";
import StatusBanner from "../components/StatusBanner";
import CompactEventCard from "../components/homepage/CompactEventCard";
import FeaturedEventCard from "../components/homepage/FeaturedEventCard";
import HeroBanner from "../components/homepage/HeroBanner";
import HomeFooter from "../components/homepage/HomeFooter";
import HomeHeader from "../components/homepage/HomeHeader";
import { useAuth } from "../context/AuthContext";
import { EXPLORE_CATEGORIES, TOP_CITIES, VENUE_DEFAULT_IMAGE } from "../utils/eventMedia";
import { scrollToSection } from "../utils/scroll";

const WHY_ONSHOW_ITEMS = [
  {
    title: "Verified Tickets",
    description: "Verified event inventory with real-time seat locking and instant digital confirmation.",
    icon: "shield",
  },
  {
    title: "24/7 Support",
    description: "Dedicated customer assistance for bookings, cancellations, and event day queries.",
    icon: "headset",
  },
  {
    title: "Secure Payments",
    description: "Protected transactions with transparent ticket pricing locked at booking time.",
    icon: "card",
  },
  {
    title: "Exclusive Offers",
    description: "Early-bird passes, curated city drops, and special festival pricing across India.",
    icon: "badge",
  },
];

function WhyIcon({ kind }) {
  const cls = "h-6 w-6 text-slate-600";
  if (kind === "shield") {
    return (
      <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.7">
        <path d="M12 3 4 6v6c0 5 3.4 8.5 8 10 4.6-1.5 8-5 8-10V6l-8-3Z" />
        <path d="m9 12 2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (kind === "headset") {
    return (
      <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.7">
        <path d="M4 13a8 8 0 0 1 16 0" />
        <rect x="2" y="13" width="4" height="6" rx="2" />
        <rect x="18" y="13" width="4" height="6" rx="2" />
        <path d="M18 19a4 4 0 0 1-4 4h-2" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === "card") {
    return (
      <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.7">
        <rect x="2" y="5" width="20" height="14" rx="2" />
        <path d="M2 10h20" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.7">
      <circle cx="12" cy="12" r="9" />
      <path d="m9 15 6-6M9.5 9.5h.01M14.5 14.5h.01" strokeLinecap="round" />
    </svg>
  );
}

const CITY_TERMS = {
  bengaluru: ["bengaluru", "bangalore"],
  bangalore: ["bengaluru", "bangalore"],
  "delhi ncr": ["delhi", "new delhi", "delhi ncr", "gurugram", "gurgaon", "noida"],
  "new delhi": ["new delhi", "delhi", "delhi ncr", "gurugram", "gurgaon", "noida"],
  mumbai: ["mumbai", "bombay"],
  kolkata: ["kolkata", "calcutta"],
  chennai: ["chennai", "madras"],
};

function matchesEventCity(event, cityLabel) {
  const lowered = (cityLabel || "").trim().toLowerCase();
  if (!lowered || lowered === "all cities") return true;
  const terms = CITY_TERMS[lowered] || [lowered];
  const haystack = [event.city, event.venue, event.state, event.full_address, event.name]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return terms.some((term) => haystack.includes(term));
}

export default function HomePage() {
  const { isAuthenticated, welcomeMessage } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [allEvents, setAllEvents] = useState([]);
  const [filteredEvents, setFilteredEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCity, setSelectedCity] = useState("New Delhi");
  const [language, setLanguage] = useState("EN");
  const [activeCategoryKey, setActiveCategoryKey] = useState("");
  const [activeFilterLabel, setActiveFilterLabel] = useState("");

  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calendarStartDate, setCalendarStartDate] = useState("");
  const [calendarEndDate, setCalendarEndDate] = useState("");
  const [bookingEvent, setBookingEvent] = useState(null);
  const handledScrollRef = useRef(false);

  const fetchUpcoming = useCallback(async () => {
    return isAuthenticated ? eventsApi.listUpcoming() : eventsApi.listPublic();
  }, [isAuthenticated]);

  const runSearch = useCallback(
    async (params = {}) => {
      return isAuthenticated ? eventsApi.search(params) : eventsApi.listPublic(params);
    },
    [isAuthenticated]
  );

  const loadInitialEvents = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchUpcoming();
      const safeData = Array.isArray(data) ? data : [];
      setAllEvents(safeData);
      setFilteredEvents(safeData);
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to load events from server."));
    } finally {
      setLoading(false);
    }
  }, [fetchUpcoming]);

  useEffect(() => {
    loadInitialEvents();
  }, [loadInitialEvents]);

  useEffect(() => {
    if (typeof window !== "undefined" && "scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }

    const requestedSection =
      location.state?.scrollTo || (location.hash ? location.hash.replace("#", "") : "");

    if (!requestedSection) {
      if (!handledScrollRef.current) {
        window.scrollTo(0, 0);
      }
      return;
    }

    handledScrollRef.current = true;
    if (requestedSection === "calendar-section") {
      setCalendarOpen(true);
    }

    const timerId = window.setTimeout(() => {
      scrollToSection(requestedSection);
      if (location.state?.scrollTo || location.hash) {
        navigate(location.pathname, { replace: true, state: null });
      }
    }, 60);

    return () => window.clearTimeout(timerId);
  }, [location.pathname, location.state, location.hash, navigate]);

  const applyFilter = async (params, label, categoryKey = "") => {
    setLoading(true);
    setError("");
    setActiveCategoryKey(categoryKey);
    setActiveFilterLabel(label);
    try {
      const results = await runSearch(params);
      setFilteredEvents(Array.isArray(results) ? results : []);
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to filter events."));
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = async (e) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      await handleClearFilters();
      return;
    }
    await applyFilter({ q: trimmed }, `Search: "${trimmed}"`);
    scrollToSection("explore-events");
  };

  const handleSelectCategory = async (item) => {
    if (activeCategoryKey === item.key) {
      await handleClearFilters();
      return;
    }
    const params = {};
    if (item.category) params.category = item.category;
    if (item.q) params.q = item.q;
    await applyFilter(params, `Category: ${item.label || item.title}`, item.key);
    scrollToSection("explore-events");
  };

  const handleCitySelect = async (city) => {
    setSelectedCity(city);
    if (city === "All Cities") {
      await handleClearFilters();
      return;
    }
    const queryTerm = city === "Delhi NCR" ? "Delhi" : city;
    await applyFilter({ city: queryTerm }, `City: ${city}`);
    scrollToSection("explore-events");
  };

  const handleVenueSelect = async (venueName) => {
    await applyFilter({ venue: venueName }, `Venue: ${venueName}`);
    scrollToSection("explore-events");
  };

  const handleCalendarFilter = async (e) => {
    e.preventDefault();
    if (!calendarStartDate && !calendarEndDate) return;
    await applyFilter(
      { start_date: calendarStartDate, end_date: calendarEndDate },
      `Calendar: ${calendarStartDate || "Any"} to ${calendarEndDate || "Any"}`
    );
    scrollToSection("explore-events");
  };

  const handleFilterOffers = async () => {
    await applyFilter({ max_price: "999" }, "Offers: ₹999 & under");
    scrollToSection("explore-events");
  };

  const handleClearFilters = async () => {
    setSearchQuery("");
    setActiveCategoryKey("");
    setActiveFilterLabel("");
    setCalendarStartDate("");
    setCalendarEndDate("");
    await loadInitialEvents();
  };

  const handleBookClick = (event) => {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    setBookingEvent(event);
  };

  const handleBookingSuccess = async () => {
    const refreshed = await fetchUpcoming();
    setAllEvents(refreshed);
    if (!activeFilterLabel) {
      setFilteredEvents(refreshed);
    } else {
      setFilteredEvents((prev) =>
        prev.map((item) => refreshed.find((r) => r.id === item.id) || item)
      );
    }
  };

  const nearYouEvents = useMemo(() => {
    if (selectedCity === "All Cities") return allEvents.slice(0, 4);
    const matched = allEvents.filter((e) => matchesEventCity(e, selectedCity));
    return matched.slice(0, 4);
  }, [allEvents, selectedCity]);

  const concertEvents = useMemo(
    () => allEvents.filter((e) => e.category === "concert").slice(0, 4),
    [allEvents]
  );

  const comedyTheatreEvents = useMemo(
    () => allEvents.filter((e) => e.category === "theatre").slice(0, 4),
    [allEvents]
  );

  const calendarPreviewEvents = useMemo(() => allEvents.slice(0, 2), [allEvents]);

  const venueCards = useMemo(() => {
    const byVenue = new Map();
    for (const evt of allEvents) {
      const venueName = (evt.venue || "").trim();
      if (!venueName) continue;
      const key = venueName.toLowerCase();
      if (!byVenue.has(key)) {
        byVenue.set(key, {
          name: venueName,
          count: 1,
          subtitle: `1 upcoming event (${evt.category})`,
          gradient: "from-indigo-800 to-slate-900",
          image: VENUE_DEFAULT_IMAGE,
        });
      } else {
        const entry = byVenue.get(key);
        entry.count += 1;
        entry.subtitle = `${entry.count} upcoming events`;
      }
    }
    return Array.from(byVenue.values());
  }, [allEvents]);

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <HomeHeader
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSearchSubmit={handleSearchSubmit}
        selectedCity={selectedCity}
        onCityChange={handleCitySelect}
        language={language}
        onToggleLanguage={() => setLanguage((prev) => (prev === "EN" ? "HI" : "EN"))}
        onExploreEvents={() => scrollToSection("explore-events")}
        onOpenCalendar={() => {
          setCalendarOpen(true);
          scrollToSection("calendar-section");
        }}
        onFilterOffers={handleFilterOffers}
        onScrollCorporate={() => scrollToSection("why-onshow")}
        onScrollMobileApp={() => scrollToSection("mobile-app")}
      />

      <main className="flex-1">
        {/* 1. Hero Banner + 2. Floating Event Category Navigation */}
        <HeroBanner
          activeCategoryKey={activeCategoryKey}
          onSelectCategory={handleSelectCategory}
          language={language}
        />

        <div className="mx-auto max-w-6xl space-y-10 px-4 pt-8 sm:px-6">
          {isAuthenticated && welcomeMessage && (
            <StatusBanner type="info" message={welcomeMessage} />
          )}
          {error && <StatusBanner type="error" message={error} onDismiss={() => setError("")} />}

          {/* 3. Trending in India */}
          <section id="explore-events" className="scroll-mt-28">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-lg font-bold text-slate-900 sm:text-xl">Trending in India</h2>
                {activeFilterLabel && (
                  <span className="inline-flex items-center gap-2 rounded-full bg-violet-100 px-3 py-1 text-xs font-semibold text-violet-800">
                    {activeFilterLabel}
                    <button
                      type="button"
                      onClick={handleClearFilters}
                      className="font-bold text-violet-950 hover:underline"
                    >
                      Clear
                    </button>
                  </span>
                )}
              </div>
              <Link to="/events" className="text-xs font-semibold text-violet-700 hover:underline">
                See All
              </Link>
            </div>

            {loading ? (
              <LoadingSpinner label="Loading upcoming events..." />
            ) : filteredEvents.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 py-10 text-center">
                <p className="text-sm font-semibold text-slate-700">
                  No upcoming events matched your selection.
                </p>
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="mt-2 text-xs font-semibold text-violet-700 hover:underline"
                >
                  Show all upcoming events
                </button>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {filteredEvents.slice(0, 4).map((event) => (
                  <FeaturedEventCard key={event.id} event={event} onBook={handleBookClick} />
                ))}
              </div>
            )}
          </section>

          {/* 4. India Event Calendar */}
          <section id="calendar-section" className="scroll-mt-28 space-y-4">
            <div className="grid gap-4 lg:grid-cols-12">
              <div className="flex flex-col justify-between gap-4 rounded-2xl border border-indigo-100 bg-gradient-to-r from-amber-50 via-purple-50 to-indigo-100 p-5 sm:flex-row sm:items-center lg:col-span-6">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">India Event Calendar</h2>
                  <p className="mt-1 text-xs text-slate-600">
                    Festivals, concerts, expos and more
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCalendarOpen((prev) => !prev)}
                  className="shrink-0 rounded-lg bg-violet-700 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-violet-800"
                >
                  View Calendar
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:col-span-6">
                {calendarPreviewEvents.length > 0 ? (
                  calendarPreviewEvents.map((event) => (
                    <CompactEventCard key={`cal-${event.id}`} event={event} showPrice />
                  ))
                ) : (
                  <div className="col-span-2 flex items-center justify-center rounded-xl border border-dashed border-slate-200 p-4 text-xs text-slate-500">
                    Upcoming calendar highlights appear here as events are published.
                  </div>
                )}
              </div>
            </div>

            {calendarOpen && (
              <form
                onSubmit={handleCalendarFilter}
                className="flex flex-wrap items-end gap-3 rounded-2xl border border-violet-200 bg-violet-50/60 p-4"
              >
                <div>
                  <label
                    htmlFor="calendar-start-date"
                    className="block text-[11px] font-semibold uppercase text-slate-600"
                  >
                    Calendar Start Date
                  </label>
                  <input
                    id="calendar-start-date"
                    type="date"
                    value={calendarStartDate}
                    onChange={(e) => setCalendarStartDate(e.target.value)}
                    className="mt-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label
                    htmlFor="calendar-end-date"
                    className="block text-[11px] font-semibold uppercase text-slate-600"
                  >
                    Calendar End Date
                  </label>
                  <input
                    id="calendar-end-date"
                    type="date"
                    value={calendarEndDate}
                    onChange={(e) => setCalendarEndDate(e.target.value)}
                    className="mt-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-lg bg-violet-700 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-800"
                >
                  Apply Dates
                </button>
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
                >
                  Reset
                </button>
              </form>
            )}
          </section>

          {/* 5. Events Near You */}
          <section>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 sm:text-xl">
                Events Near You ({selectedCity})
              </h2>
              <Link to="/events" className="text-xs font-semibold text-violet-700 hover:underline">
                See All
              </Link>
            </div>
            {nearYouEvents.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {nearYouEvents.map((event) => (
                  <CompactEventCard key={`near-${event.id}`} event={event} />
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">No upcoming events near {selectedCity} right now.</p>
            )}
          </section>

          {/* 6. Explore by Categories */}
          <section>
            <h2 className="mb-4 text-lg font-bold text-slate-900 sm:text-xl">
              Explore by Categories
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {EXPLORE_CATEGORIES.map((cat) => (
                <button
                  key={cat.title}
                  type="button"
                  onClick={() =>
                    applyFilter(
                      {
                        ...(cat.category ? { category: cat.category } : {}),
                        ...(cat.q ? { q: cat.q } : {}),
                      },
                      `Category: ${cat.title}`
                    )
                  }
                  className={`group relative flex h-24 items-end overflow-hidden rounded-xl bg-gradient-to-br ${cat.gradient} p-3 text-left text-white shadow-sm transition hover:scale-[1.02] hover:shadow-md`}
                >
                  <img
                    src={cat.image}
                    alt={cat.title}
                    className="absolute inset-0 h-full w-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                  <div className="absolute inset-0 bg-black/25 transition group-hover:bg-black/15" />
                  <span className="relative z-10 text-xs font-bold leading-snug">{cat.title}</span>
                </button>
              ))}
            </div>
          </section>

          {/* 7. Top Cities */}
          <section id="top-cities" className="scroll-mt-28">
            <h2 className="mb-4 text-lg font-bold text-slate-900 sm:text-xl">Top Cities</h2>
            <div className="grid grid-cols-4 gap-4 sm:grid-cols-8">
              {TOP_CITIES.map((city) => {
                const isSelected = selectedCity === city.name;
                return (
                  <button
                    key={city.name}
                    type="button"
                    onClick={() => handleCitySelect(city.name)}
                    className="group flex flex-col items-center gap-1.5"
                  >
                    <span
                      className={`relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br ${city.gradient} text-center text-[11px] font-bold text-white shadow-sm transition group-hover:scale-105 sm:h-20 sm:w-20 ${
                        isSelected ? "ring-3 ring-violet-600 ring-offset-2" : ""
                      }`}
                    >
                      <img
                        src={city.image}
                        alt={city.name}
                        className="absolute inset-0 h-full w-full object-cover"
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                        }}
                      />
                      <span className="absolute inset-0 bg-black/30" />
                      <span className="relative z-10 px-1">{city.name}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 8. Upcoming Concerts & Festivals */}
          <section>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 sm:text-xl">
                Upcoming Concerts &amp; Festivals
              </h2>
              <Link to="/events" className="text-xs font-semibold text-violet-700 hover:underline">
                See All
              </Link>
            </div>
            {concertEvents.length > 0 ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {concertEvents.map((event) => (
                  <FeaturedEventCard key={`conc-${event.id}`} event={event} onBook={handleBookClick} />
                ))}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                No upcoming concerts published yet.
              </p>
            )}
          </section>

          {/* 9. Stand-Up Comedy & Theatre */}
          <section>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 sm:text-xl">
                Stand-Up Comedy &amp; Theatre
              </h2>
              <Link to="/events" className="text-xs font-semibold text-violet-700 hover:underline">
                See All
              </Link>
            </div>
            {comedyTheatreEvents.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {comedyTheatreEvents.map((event) => (
                  <CompactEventCard key={`thea-${event.id}`} event={event} />
                ))}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                No upcoming stand-up or theatre events published yet.
              </p>
            )}
          </section>

          {/* 10. Mobile App Promotion */}
          <section id="mobile-app" className="scroll-mt-28">
            <div className="relative overflow-hidden rounded-2xl border border-indigo-100 bg-gradient-to-r from-amber-50 via-purple-50 to-indigo-100 px-6 py-8 sm:px-10">
              <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
                <div className="max-w-lg">
                  <h2 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
                    Get the ONSHOW Mobile App
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-600">
                    Book events on the go! Scan, enter, and live the moments.
                  </p>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => scrollToSection("mobile-app")}
                      className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      <span>Download on the</span>
                      <strong className="text-sm">App Store</strong>
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollToSection("mobile-app")}
                      className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      <span>GET IT ON</span>
                      <strong className="text-sm">Google Play</strong>
                    </button>
                  </div>
                </div>

                {/* Phone mockup preview */}
                <div className="hidden rotate-6 rounded-3xl border-4 border-slate-900 bg-white p-3 shadow-xl md:block w-48">
                  <div className="h-2 w-12 mx-auto rounded-full bg-slate-200 mb-2" />
                  <div className="rounded-xl bg-gradient-to-br from-violet-700 to-fuchsia-600 p-3 text-white">
                    <p className="text-[10px] font-bold uppercase tracking-wider">ONSHOW PASS</p>
                    <p className="mt-1 text-xs font-extrabold">Live the Moments</p>
                  </div>
                  <div className="mt-2 space-y-1 text-[10px] text-slate-600">
                    <p className="font-bold text-slate-900">Instant Entry QR</p>
                    <p>Confirmed Tickets • Fast Check-In</p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 11. Why ONSHOW */}
          <section id="why-onshow" className="scroll-mt-28">
            <h2 className="mb-5 text-lg font-bold text-slate-900 sm:text-xl">Why ONSHOW</h2>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {WHY_ONSHOW_ITEMS.map((item) => (
                <div key={item.title} className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50">
                    <WhyIcon kind={item.icon} />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                      {item.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 12. Browse Events by Venue */}
          <section id="venues-section" className="scroll-mt-28">
            <h2 className="mb-4 text-lg font-bold text-slate-900 sm:text-xl">
              Browse Events by Venue
            </h2>
            {venueCards.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                No event venues available yet.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {venueCards.map((venue) => (
                  <button
                    key={venue.name}
                    type="button"
                    onClick={() => handleVenueSelect(venue.name)}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2.5 text-left shadow-sm transition hover:border-violet-300 hover:shadow-md"
                  >
                    <span
                      className={`relative flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br ${venue.gradient} text-[10px] font-bold uppercase text-white`}
                    >
                      <img
                        src={venue.image}
                        alt={venue.name}
                        className="absolute inset-0 h-full w-full object-cover"
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                        }}
                      />
                      <span className="relative z-10">Venue</span>
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-bold text-slate-900">
                        {venue.name}
                      </span>
                      <span className="block truncate text-[11px] text-slate-500">
                        {venue.subtitle}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>

      {/* 13. Footer with mandatory Rayyan credit */}
      <HomeFooter onSelectCategory={handleSelectCategory} onSelectCity={handleCitySelect} />

      {bookingEvent && (
        <BookingModal
          event={bookingEvent}
          onClose={() => setBookingEvent(null)}
          onSuccess={handleBookingSuccess}
        />
      )}
    </div>
  );
}
