import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { extractErrorMessage } from "../api/axiosClient";
import { eventsApi } from "../api/eventsApi";
import BookingModal from "../components/BookingModal";
import LoadingSpinner from "../components/LoadingSpinner";
import StatusBanner from "../components/StatusBanner";
import ExploreControlsBar from "../components/explore/ExploreControlsBar";
import ExploreEventCard from "../components/explore/ExploreEventCard";
import ExploreSidebar from "../components/explore/ExploreSidebar";
import HomeFooter from "../components/homepage/HomeFooter";
import HomeHeader from "../components/homepage/HomeHeader";
import { useAuth } from "../context/AuthContext";
import {
  EXPLORE_CATEGORY_CHIPS,
  buildBackendSearchParams,
  computeFilterCounts,
  filterAndSortEvents,
} from "../utils/exploreFilters";

function toggleArrayItem(items, value) {
  return items.includes(value) ? items.filter((item) => item !== value) : [...items, value];
}

export default function ExploreEventsPage() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [baseEvents, setBaseEvents] = useState([]);
  const [backendEvents, setBackendEvents] = useState([]);
  const [countsReady, setCountsReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchQuery, setSearchQuery] = useState(() => searchParams.get("q") || "");
  const [submittedSearch, setSubmittedSearch] = useState(() => searchParams.get("q") || "");
  const [selectedCity, setSelectedCity] = useState(() => searchParams.get("city") || "New Delhi");
  const [activeCityFilter, setActiveCityFilter] = useState(() => searchParams.get("city") || "");
  const [language, setLanguage] = useState("EN");

  const [selectedCategories, setSelectedCategories] = useState(() => {
    const initialCat = searchParams.get("category");
    return initialCat ? [initialCat] : [];
  });
  const [selectedDates, setSelectedDates] = useState([]);
  const [dateStart, setDateStart] = useState("");
  const [dateEnd, setDateEnd] = useState("");
  const [selectedPrices, setSelectedPrices] = useState([]);
  const [selectedVenues, setSelectedVenues] = useState([]);
  const [selectedFormats, setSelectedFormats] = useState([]);

  const [sortBy, setSortBy] = useState("relevance");
  const [viewMode, setViewMode] = useState("grid");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [bookingEvent, setBookingEvent] = useState(null);

  const requestIdRef = useRef(0);

  const fetchUpcoming = useCallback(async () => {
    return isAuthenticated ? eventsApi.listUpcoming() : eventsApi.listPublic();
  }, [isAuthenticated]);

  const runBackendSearch = useCallback(
    async (params = {}) => {
      return isAuthenticated ? eventsApi.search(params) : eventsApi.listPublic(params);
    },
    [isAuthenticated]
  );

  const loadBaseEvents = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    setError("");
    try {
      const data = await fetchUpcoming();
      if (reqId !== requestIdRef.current) return;
      const safeData = Array.isArray(data) ? data : [];
      setBaseEvents(safeData);
      setBackendEvents(safeData);
      setCountsReady(true);
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      setCountsReady(false);
      setError(extractErrorMessage(err, "Unable to load events from server."));
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [fetchUpcoming]);

  useEffect(() => {
    loadBaseEvents();
  }, [loadBaseEvents]);

  const backendSearchParams = useMemo(
    () =>
      buildBackendSearchParams({
        searchQuery: submittedSearch,
        selectedCategories,
        selectedDates,
        dateStart,
        dateEnd,
        selectedPrices,
        selectedVenues,
        activeCity: activeCityFilter,
      }),
    [
      submittedSearch,
      selectedCategories,
      selectedDates,
      dateStart,
      dateEnd,
      selectedPrices,
      selectedVenues,
      activeCityFilter,
    ]
  );

  const backendQueryKey = useMemo(() => JSON.stringify(backendSearchParams), [backendSearchParams]);

  useEffect(() => {
    if (!countsReady) return;
    if (backendQueryKey === "{}") {
      setBackendEvents(baseEvents);
      return;
    }

    let cancelled = false;
    const reqId = ++requestIdRef.current;
    setLoading(true);
    setError("");

    runBackendSearch(backendSearchParams)
      .then((results) => {
        if (cancelled || reqId !== requestIdRef.current) return;
        setBackendEvents(Array.isArray(results) ? results : []);
      })
      .catch((err) => {
        if (cancelled || reqId !== requestIdRef.current) return;
        setError(extractErrorMessage(err, "Unable to filter events."));
      })
      .finally(() => {
        if (!cancelled && reqId === requestIdRef.current) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [backendQueryKey, backendSearchParams, baseEvents, countsReady, runBackendSearch]);

  const activeChipKey = useMemo(() => {
    if (selectedCategories.length !== 1) return selectedCategories.length === 0 ? "all" : "";
    const matched = EXPLORE_CATEGORY_CHIPS.find((c) => c.sidebarKey === selectedCategories[0]);
    return matched ? matched.key : "";
  }, [selectedCategories]);

  const hasActiveFilters = Boolean(
    submittedSearch ||
      activeCityFilter ||
      selectedCategories.length > 0 ||
      selectedDates.length > 0 ||
      selectedPrices.length > 0 ||
      selectedVenues.length > 0 ||
      selectedFormats.length > 0
  );

  const counts = useMemo(() => computeFilterCounts(baseEvents), [baseEvents]);

  const displayedEvents = useMemo(
    () =>
      filterAndSortEvents(
        backendEvents,
        {
          searchQuery: submittedSearch,
          selectedCategories,
          selectedDates,
          dateStart,
          dateEnd,
          selectedPrices,
          selectedVenues,
          selectedFormats,
          activeCity: activeCityFilter,
        },
        sortBy
      ),
    [
      backendEvents,
      submittedSearch,
      selectedCategories,
      selectedDates,
      dateStart,
      dateEnd,
      selectedPrices,
      selectedVenues,
      selectedFormats,
      activeCityFilter,
      sortBy,
    ]
  );

  const handleClearFilters = useCallback(() => {
    setSearchQuery("");
    setSubmittedSearch("");
    setActiveCityFilter("");
    setSelectedCity("New Delhi");
    setSelectedCategories([]);
    setSelectedDates([]);
    setDateStart("");
    setDateEnd("");
    setSelectedPrices([]);
    setSelectedVenues([]);
    setSelectedFormats([]);
    setSortBy("relevance");
    if (searchParams.toString()) {
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const handleSelectChip = (chip) => {
    if (chip.key === "all" || !chip.sidebarKey) {
      setSelectedCategories([]);
      return;
    }
    setSelectedCategories((prev) =>
      prev.length === 1 && prev[0] === chip.sidebarKey ? [] : [chip.sidebarKey]
    );
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setSubmittedSearch(searchQuery.trim());
  };

  const handleCityChange = (city) => {
    setSelectedCity(city);
    setActiveCityFilter(city === "All Cities" ? "" : city);
  };

  const handleBookClick = (event) => {
    if (!isAuthenticated) {
      navigate("/login", {
        state: { redirectTo: `/events/${event.id}`, openBooking: true },
      });
      return;
    }
    setBookingEvent(event);
  };

  const handleBookingSuccess = async () => {
    await loadBaseEvents();
  };

  const handleRetry = () => {
    loadBaseEvents();
  };

  const headingCity = selectedCity || "New Delhi";

  return (
    <div id="explore-page-top" className="flex min-h-screen flex-col bg-white text-slate-900">
      <HomeHeader
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSearchSubmit={handleSearchSubmit}
        selectedCity={selectedCity}
        onCityChange={handleCityChange}
        language={language}
        onToggleLanguage={() => setLanguage((prev) => (prev === "EN" ? "HI" : "EN"))}
        onExploreEvents={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        onOpenCalendar={() => navigate("/", { state: { scrollTo: "calendar-section" } })}
        onFilterOffers={() => {
          setSelectedPrices(["free", "under_500"]);
        }}
        onScrollCorporate={() => navigate("/", { state: { scrollTo: "why-onshow" } })}
        onScrollMobileApp={() => navigate("/", { state: { scrollTo: "mobile-app" } })}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6">
        <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1.5 text-xs text-slate-500">
          <Link to="/" className="font-medium hover:text-violet-700">
            Home
          </Link>
          <span aria-hidden="true">&rsaquo;</span>
          <span className="font-semibold text-slate-800">Explore Events</span>
        </nav>

        <div className="mb-3 flex justify-end lg:hidden">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
          >
            {mobileFiltersOpen ? "Hide Filters" : "Filters"}
          </button>
        </div>

        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          <div className={mobileFiltersOpen ? "block" : "hidden lg:block"}>
            <ExploreSidebar
              counts={counts}
              countsReady={countsReady}
              selectedCategories={selectedCategories}
              onToggleCategory={(key) => setSelectedCategories((prev) => toggleArrayItem(prev, key))}
              selectedDates={selectedDates}
              onToggleDate={(key) => setSelectedDates((prev) => toggleArrayItem(prev, key))}
              dateStart={dateStart}
              dateEnd={dateEnd}
              onDateRangeChange={({ dateStart: s, dateEnd: e }) => {
                setDateStart(s);
                setDateEnd(e);
              }}
              selectedPrices={selectedPrices}
              onTogglePrice={(key) => setSelectedPrices((prev) => toggleArrayItem(prev, key))}
              selectedVenues={selectedVenues}
              onToggleVenue={(key) => setSelectedVenues((prev) => toggleArrayItem(prev, key))}
              selectedFormats={selectedFormats}
              onToggleFormat={(key) => setSelectedFormats((prev) => toggleArrayItem(prev, key))}
              hasActiveFilters={hasActiveFilters}
              onClearFilters={handleClearFilters}
            />
          </div>

          <section className="min-w-0 flex-1 space-y-5">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Explore Events in {headingCity}
            </h1>

            <ExploreControlsBar
              activeChipKey={activeChipKey}
              onSelectChip={handleSelectChip}
              sortBy={sortBy}
              onSortChange={setSortBy}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
            />

            {error && (
              <div className="space-y-3">
                <StatusBanner type="error" message={error} onDismiss={() => setError("")} />
                <div>
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700"
                  >
                    Retry
                  </button>
                </div>
              </div>
            )}

            {loading ? (
              <LoadingSpinner label="Loading upcoming events..." />
            ) : error ? null : baseEvents.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 py-14 text-center">
                <p className="text-base font-semibold text-slate-800">No events available right now.</p>
                <p className="mt-1 text-xs text-slate-500">
                  Upcoming live events will appear here once published.
                </p>
                <button
                  type="button"
                  onClick={loadBaseEvents}
                  className="mt-4 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700"
                >
                  Refresh Events
                </button>
              </div>
            ) : displayedEvents.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 py-14 text-center">
                <p className="text-base font-semibold text-slate-800">
                  No events match your selected filters.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Try removing some filters or searching for another keyword or city.
                </p>
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="mt-4 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div
                data-testid="explore-events-container"
                data-view={viewMode}
                className={
                  viewMode === "list"
                    ? "grid grid-cols-1 gap-4"
                    : "grid grid-cols-1 gap-4 xl:grid-cols-2"
                }
              >
                {displayedEvents.map((event) => (
                  <ExploreEventCard
                    key={event.id}
                    event={event}
                    viewMode={viewMode}
                    onBook={handleBookClick}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      </main>

      <HomeFooter
        onSelectCategory={(cat) => {
          if (cat.key) {
            const matchedChip = EXPLORE_CATEGORY_CHIPS.find((c) => c.key === cat.key || c.sidebarKey === cat.key);
            if (matchedChip?.sidebarKey) {
              setSelectedCategories([matchedChip.sidebarKey]);
              window.scrollTo({ top: 0, behavior: "smooth" });
              return;
            }
          }
          handleClearFilters();
        }}
        onSelectCity={(city) => {
          handleCityChange(city);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />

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
