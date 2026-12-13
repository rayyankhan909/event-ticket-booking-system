import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { extractErrorMessage } from "../api/axiosClient";
import { eventsApi } from "../api/eventsApi";
import { seatsApi } from "../api/seatsApi";
import LoadingSpinner from "../components/LoadingSpinner";
import StatusBanner from "../components/StatusBanner";
import HomeHeader from "../components/homepage/HomeHeader";
import SeatAvailabilityWidget from "../components/seats/SeatAvailabilityWidget";
import SeatCartSummary from "../components/seats/SeatCartSummary";
import SeatLegendBar from "../components/seats/SeatLegendBar";
import SeatMapCanvas from "../components/seats/SeatMapCanvas";
import { useAuth } from "../context/AuthContext";
import { formatShortDate } from "../utils/formatters";

export default function ChooseSeatsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const [event, setEvent] = useState(null);
  const [seatMap, setSeatMap] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [reservedUntil, setReservedUntil] = useState(null);
  const [remainingSeconds, setRemainingSeconds] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCity, setSelectedCity] = useState("New Delhi");
  const [language, setLanguage] = useState("EN");

  const loadSeatExperience = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [eventData, mapData] = await Promise.all([
        isAuthenticated ? eventsApi.getById(id) : eventsApi.getPublicById(id),
        isAuthenticated ? seatsApi.getMap(id) : seatsApi.getPublicMap(id),
      ]);
      setEvent(eventData);
      setSeatMap(mapData);

      const heldSeats = (mapData?.seats || []).filter((s) => s.reserved_by_me);
      if (heldSeats.length > 0) {
        setSelectedIds(heldSeats.map((s) => s.id));
        setReservedUntil(heldSeats[0].reserved_until || null);
      } else {
        setReservedUntil(null);
      }
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to load interactive seat map."));
    } finally {
      setLoading(false);
    }
  }, [id, isAuthenticated]);

  useEffect(() => {
    loadSeatExperience();
  }, [loadSeatExperience]);

  useEffect(() => {
    if (!reservedUntil) {
      setRemainingSeconds(null);
      return undefined;
    }
    const updateTimer = () => {
      const diff = Math.max(0, Math.floor((new Date(reservedUntil).getTime() - Date.now()) / 1000));
      setRemainingSeconds(diff);
      if (diff === 0) {
        setReservedUntil(null);
        loadSeatExperience();
      }
    };
    updateTimer();
    const timer = window.setInterval(updateTimer, 1000);
    return () => window.clearInterval(timer);
  }, [reservedUntil, loadSeatExperience]);

  const handleToggleSeat = (seat) => {
    setError("");
    setSelectedIds((prev) =>
      prev.includes(seat.id) ? prev.filter((item) => item !== seat.id) : [...prev, seat.id]
    );
  };

  const handleRemoveSeat = (seatId) => {
    setSelectedIds((prev) => prev.filter((item) => item !== seatId));
  };

  const handleClearSelection = () => {
    setSelectedIds([]);
  };

  const handleReleaseHold = async () => {
    if (!isAuthenticated) return;
    try {
      const updatedMap = await seatsApi.release(id);
      setSeatMap(updatedMap);
      setSelectedIds([]);
      setReservedUntil(null);
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to release seat reservation."));
    }
  };

  const handleProceedToPayment = async () => {
    if (selectedIds.length === 0) {
      setError("Please select at least one available seat before proceeding.");
      return;
    }
    if (!isAuthenticated) {
      navigate("/login", { state: { redirectTo: `/events/${id}/seats` } });
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const reservation = await seatsApi.reserve(id, selectedIds);
      setReservedUntil(reservation.reservation_expires_at);
      navigate(`/payment?eventId=${id}&seatIds=${selectedIds.join(",")}`);
    } catch (err) {
      setError(extractErrorMessage(err, "Selected seats could not be reserved. Refreshing map..."));
      await loadSeatExperience();
    } finally {
      setSubmitting(false);
    }
  };

  const selectedSeats = useMemo(() => {
    const idSet = new Set(selectedIds);
    return (seatMap?.seats || []).filter((s) => idSet.has(s.id));
  }, [seatMap, selectedIds]);

  const headerProps = {
    searchQuery,
    onSearchChange: setSearchQuery,
    onSearchSubmit: (e) => {
      e.preventDefault();
      navigate("/", { state: { scrollTo: "explore-events" } });
    },
    selectedCity,
    onCityChange: (nextCity) => {
      setSelectedCity(nextCity);
      navigate("/", { state: { scrollTo: "explore-events" } });
    },
    language,
    onToggleLanguage: () => setLanguage((prev) => (prev === "EN" ? "HI" : "EN")),
    onExploreEvents: () => navigate("/events"),
    onOpenCalendar: () => navigate("/", { state: { scrollTo: "calendar-section" } }),
    onFilterOffers: () => navigate("/", { state: { scrollTo: "explore-events" } }),
    onScrollCorporate: () => navigate("/", { state: { scrollTo: "why-onshow" } }),
    onScrollMobileApp: () => navigate("/", { state: { scrollTo: "mobile-app" } }),
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <HomeHeader {...headerProps} />

      {/* Event context + 3-Step progress strip matching screenshot */}
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6">
          {event && (
            <p className="text-xs font-medium text-slate-600">
              <strong className="text-slate-900">{event.name}</strong> &mdash; {event.venue}{" "}
              {event.city ? `• ${event.city}` : ""} | {formatShortDate(event.event_datetime)}
            </p>
          )}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3">
            <Link
              to={`/events/${id}`}
              className="text-xs font-semibold text-slate-600 hover:text-violet-700"
            >
              &larr; Back to Event
            </Link>

            <nav aria-label="Seat checkout progress" className="flex items-center gap-3 text-xs sm:text-sm">
              <span className="border-b-2 border-violet-700 pb-0.5 font-bold text-slate-900">
                1. Choose Seats
              </span>
              <span className="h-px w-8 bg-slate-300" aria-hidden="true" />
              <span className="font-medium text-slate-400">2. Payment</span>
              <span className="h-px w-8 bg-slate-300" aria-hidden="true" />
              <span className="font-medium text-slate-400">3. Confirmation</span>
            </nav>

            <div className="hidden w-20 sm:block" aria-hidden="true" />
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {error && (
          <div className="mb-4">
            <StatusBanner type="error" message={error} onDismiss={() => setError("")} />
          </div>
        )}

        {loading ? (
          <LoadingSpinner label="Loading seating layout..." />
        ) : !event || !seatMap ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="text-sm font-bold text-slate-700">Unable to display event seating.</p>
            <Link to={`/events/${id}`} className="mt-3 inline-block text-xs font-semibold text-violet-700 hover:underline">
              Return to Event Details
            </Link>
          </div>
        ) : event.seating_type !== "assigned" ? (
          <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
            <h1 className="text-lg font-extrabold text-slate-900">General Admission Event</h1>
            <p className="mt-2 text-xs text-slate-600">
              {event.name} uses General Admission ticketing without individual seat assignments.
            </p>
            <Link
              to={`/events/${id}`}
              className="mt-4 inline-block rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-violet-700"
            >
              Select Ticket Quantity
            </Link>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
            <div className="space-y-4 lg:col-span-8">
              <div className="flex justify-center lg:justify-end">
                <SeatLegendBar />
              </div>

              <SeatMapCanvas
                venueName={event.venue}
                seats={seatMap.seats}
                selectedIds={selectedIds}
                onToggleSeat={handleToggleSeat}
                onClearSelection={handleClearSelection}
              />
            </div>

            <aside className="space-y-5 lg:col-span-4">
              <SeatCartSummary
                eventName={event.name}
                selectedSeats={selectedSeats}
                onRemoveSeat={handleRemoveSeat}
                onClearSelection={handleClearSelection}
                onProceedToPayment={handleProceedToPayment}
                onReleaseHold={handleReleaseHold}
                hasActiveHold={Boolean(reservedUntil)}
                remainingSeconds={remainingSeconds}
                submitting={submitting}
              />

              <SeatAvailabilityWidget availability={seatMap.availability} />
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
