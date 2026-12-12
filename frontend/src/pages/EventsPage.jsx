import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { extractErrorMessage } from "../api/axiosClient";
import { eventsApi } from "../api/eventsApi";
import BookingModal from "../components/BookingModal";
import EventCard from "../components/EventCard";
import LoadingSpinner from "../components/LoadingSpinner";
import StatusBanner from "../components/StatusBanner";
import { useAuth } from "../context/AuthContext";

const INITIAL_FILTERS = {
  name: "",
  venue: "",
  category: "",
  start_date: "",
  end_date: "",
  min_price: "",
  max_price: "",
};

export default function EventsPage() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [activeSearch, setActiveSearch] = useState(false);

  const loadEvents = useCallback(
    async (searchFilters = null) => {
      setLoading(true);
      setError("");
      try {
        const data = isAuthenticated
          ? searchFilters
            ? await eventsApi.search(searchFilters)
            : await eventsApi.listUpcoming()
          : await eventsApi.listPublic(searchFilters || {});
        setEvents(data);
      } catch (err) {
        setError(extractErrorMessage(err, "Failed to load events."));
      } finally {
        setLoading(false);
      }
    },
    [isAuthenticated]
  );

  const handleBookClick = (event) => {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    setSelectedEvent(event);
  };

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const handleSearchSubmit = async (e) => {
    e.preventDefault();
    setActiveSearch(true);
    await loadEvents(filters);
  };

  const handleReset = async () => {
    setFilters(INITIAL_FILTERS);
    setActiveSearch(false);
    await loadEvents(null);
  };

  const handleBookingSuccess = async () => {
    await loadEvents(activeSearch ? filters : null);
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Upcoming Events</h1>
        <p className="mt-1 text-sm text-slate-600">
          Browse live events or filter by name, venue, category, date range, and price.
        </p>
      </div>

      <form
        onSubmit={handleSearchSubmit}
        className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="filter-name" className="block text-xs font-semibold uppercase text-slate-500">
              Search by name
            </label>
            <input
              id="filter-name"
              name="name"
              value={filters.name}
              onChange={handleFilterChange}
              placeholder="e.g. Jazz, Summit"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="filter-venue" className="block text-xs font-semibold uppercase text-slate-500">
              Venue
            </label>
            <input
              id="filter-venue"
              name="venue"
              value={filters.venue}
              onChange={handleFilterChange}
              placeholder="e.g. Arena"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="filter-category" className="block text-xs font-semibold uppercase text-slate-500">
              Category
            </label>
            <select
              id="filter-category"
              name="category"
              value={filters.category}
              onChange={handleFilterChange}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All categories</option>
              <option value="concert">Concert</option>
              <option value="conference">Conference</option>
              <option value="sports">Sports</option>
              <option value="theatre">Theatre</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="filter-min-price" className="block text-xs font-semibold uppercase text-slate-500">
                Min Price
              </label>
              <input
                id="filter-min-price"
                name="min_price"
                type="number"
                min="0"
                step="0.01"
                value={filters.min_price}
                onChange={handleFilterChange}
                placeholder="0"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="filter-max-price" className="block text-xs font-semibold uppercase text-slate-500">
                Max Price
              </label>
              <input
                id="filter-max-price"
                name="max_price"
                type="number"
                min="0"
                step="0.01"
                value={filters.max_price}
                onChange={handleFilterChange}
                placeholder="500"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="filter-start-date" className="block text-xs font-semibold uppercase text-slate-500">
              Start Date
            </label>
            <input
              id="filter-start-date"
              name="start_date"
              type="date"
              value={filters.start_date}
              onChange={handleFilterChange}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="filter-end-date" className="block text-xs font-semibold uppercase text-slate-500">
              End Date
            </label>
            <input
              id="filter-end-date"
              name="end_date"
              type="date"
              value={filters.end_date}
              onChange={handleFilterChange}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex items-end gap-2 sm:col-span-2">
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Search Events
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Reset
            </button>
          </div>
        </div>
      </form>

      <div className="mb-4">
        <StatusBanner type="error" message={error} onDismiss={() => setError("")} />
      </div>

      {loading ? (
        <LoadingSpinner label="Loading events..." />
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center">
          <p className="text-base font-semibold text-slate-700">No upcoming events found.</p>
          <p className="mt-1 text-sm text-slate-500">
            Try clearing your filters or check back later for new events.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard key={event.id} event={event} onBook={handleBookClick} />
          ))}
        </div>
      )}

      {selectedEvent && (
        <BookingModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onSuccess={handleBookingSuccess}
        />
      )}
    </section>
  );
}
