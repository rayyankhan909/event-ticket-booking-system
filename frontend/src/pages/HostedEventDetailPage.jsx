import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { extractErrorMessage } from "../api/axiosClient";
import { eventsApi } from "../api/eventsApi";
import LoadingSpinner from "../components/LoadingSpinner";
import StatusBanner from "../components/StatusBanner";
import HomeFooter from "../components/homepage/HomeFooter";
import HomeHeader from "../components/homepage/HomeHeader";
import { getCategoryTheme } from "../utils/eventMedia";
import { formatEventDate, formatINR } from "../utils/formatters";

export default function HostedEventDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [seatsInput, setSeatsInput] = useState("10");
  const [addingSeats, setAddingSeats] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCity, setSelectedCity] = useState("New Delhi");
  const [language, setLanguage] = useState("EN");

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await eventsApi.getHostedById(id);
      setEvent(data);
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to load hosted event details."));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleAddSeats = async (e) => {
    e.preventDefault();
    const seats = Number(seatsInput);
    if (!Number.isInteger(seats) || seats < 1) {
      setError("Please enter a whole number of at least 1 seat to add.");
      return;
    }

    setAddingSeats(true);
    setError("");
    setSuccess("");
    try {
      await eventsApi.addHostedSeats(id, seats);
      setSuccess(`Added ${seats} seat(s) to this event.`);
      await loadDetail();
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to add seats."));
    } finally {
      setAddingSeats(false);
    }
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
      <div className="min-h-screen bg-[#fafafc] text-slate-900">
        <HomeHeader {...headerProps} />
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <LoadingSpinner label="Loading hosted event dashboard..." />
        </div>
        <HomeFooter {...footerProps} />
      </div>
    );
  }

  if (error && !event) {
    return (
      <div className="min-h-screen bg-[#fafafc] text-slate-900">
        <HomeHeader {...headerProps} />
        <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
          <StatusBanner type="error" message={error} />
          <Link
            to="/hosted-events"
            className="mt-4 inline-block text-sm font-semibold text-violet-700 hover:underline"
          >
            &larr; Back to My Hosted Events
          </Link>
        </div>
        <HomeFooter {...footerProps} />
      </div>
    );
  }

  if (!event) return null;

  const theme = getCategoryTheme(event.category);
  const bookings = Array.isArray(event.bookings) ? event.bookings : [];

  return (
    <div className="min-h-screen bg-[#fafafc] text-slate-900">
      <HomeHeader {...headerProps} />

      <div className="mx-auto max-w-6xl px-4 pb-12 pt-5 sm:px-6">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
          <Link to="/" className="font-medium hover:text-violet-700">
            Home
          </Link>
          <span aria-hidden="true">&rsaquo;</span>
          <Link to="/hosted-events" className="font-medium hover:text-violet-700">
            My Hosted Events
          </Link>
          <span aria-hidden="true">&rsaquo;</span>
          <span className="font-semibold text-slate-800">{event.name}</span>
        </nav>

        <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="rounded-full bg-violet-100 px-3 py-0.5 text-xs font-semibold text-violet-800">
              {theme.label} &bull; {event.event_code}
            </span>
            <h1 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              {event.name}
            </h1>
            <p className="mt-1 text-xs text-slate-500 sm:text-sm">
              {event.venue} &bull; {formatEventDate(event.event_datetime)}
            </p>
          </div>
          <Link
            to={`/events/${event.id}`}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            View Public Event Page
          </Link>
        </div>

        <div className="mt-4 space-y-2">
          <StatusBanner type="error" message={error} onDismiss={() => setError("")} />
          <StatusBanner type="success" message={success} onDismiss={() => setSuccess("")} />
        </div>

        {/* Real Sales Metrics */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <p className="text-xs font-semibold uppercase text-slate-500">Confirmed Bookings</p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">
              {event.confirmed_bookings_count}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <p className="text-xs font-semibold uppercase text-slate-500">Tickets Sold</p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">{event.tickets_sold}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <p className="text-xs font-semibold uppercase text-slate-500">Gross Revenue</p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-700">
              {formatINR(event.total_revenue)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <p className="text-xs font-semibold uppercase text-slate-500">Seat Inventory</p>
            <p className="mt-1 text-2xl font-extrabold text-violet-700">
              {event.available_seats} / {event.total_seats ?? event.available_seats}
            </p>
          </div>
        </div>

        {/* Event Info + Add Seats */}
        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-2">
            <h2 className="text-base font-bold text-slate-900">Event Details</h2>
            {event.description && (
              <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
                {event.description}
              </p>
            )}
            <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
              <div>
                <dt className="font-semibold text-slate-500">Starting Ticket Price</dt>
                <dd className="mt-0.5 font-bold text-slate-900">
                  {formatINR(event.ticket_price)}
                </dd>
              </div>
              {event.organizer_name && (
                <div>
                  <dt className="font-semibold text-slate-500">Organizer</dt>
                  <dd className="mt-0.5 font-bold text-slate-900">{event.organizer_name}</dd>
                </div>
              )}
              {event.cancellation_policy && (
                <div>
                  <dt className="font-semibold text-slate-500">Cancellation Policy</dt>
                  <dd className="mt-0.5 font-bold text-slate-900">{event.cancellation_policy}</dd>
                </div>
              )}
            </dl>
          </div>

          <form
            onSubmit={handleAddSeats}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
          >
            <h2 className="text-base font-bold text-slate-900">Add Seats</h2>
            <p className="mt-1 text-xs text-slate-500">
              Expand capacity atomically without interrupting live ticket sales.
            </p>
            <label htmlFor="add-seats-input" className="mt-3 block text-xs font-semibold text-slate-700">
              Additional Seats
            </label>
            <input
              id="add-seats-input"
              type="number"
              min="1"
              step="1"
              value={seatsInput}
              onChange={(e) => setSeatsInput(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
            />
            <button
              type="submit"
              disabled={addingSeats}
              className="mt-3 w-full rounded-xl bg-violet-700 px-4 py-2 text-xs font-bold text-white hover:bg-violet-800 disabled:opacity-60"
            >
              {addingSeats ? "Adding..." : "Add Seats"}
            </button>
          </form>
        </div>

        {/* Persisted Bookings Table */}
        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h2 className="text-base font-bold text-slate-900">Recent Ticket Bookings</h2>

          {bookings.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">
              No bookings have been placed for this event yet.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Order</th>
                    <th className="py-2 pr-4">Attendee</th>
                    <th className="py-2 pr-4">Tickets</th>
                    <th className="py-2 pr-4">Amount</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2">Booked At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bookings.map((booking) => (
                    <tr key={booking.id}>
                      <td className="py-2.5 pr-4 font-mono font-semibold text-slate-800">
                        Order #{booking.id}
                      </td>
                      <td className="py-2.5 pr-4 font-medium text-slate-800">
                        {booking.attendee_name}
                      </td>
                      <td className="py-2.5 pr-4">{booking.ticket_count}</td>
                      <td className="py-2.5 pr-4 font-bold text-slate-900">
                        {formatINR(booking.total_amount)}
                      </td>
                      <td className="py-2.5 pr-4">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            booking.status === "CONFIRMED"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {booking.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-slate-500">
                        {formatEventDate(booking.booked_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <HomeFooter {...footerProps} />
    </div>
  );
}
