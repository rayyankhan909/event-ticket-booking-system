import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { extractErrorMessage } from "../api/axiosClient";
import { eventsApi } from "../api/eventsApi";
import LoadingSpinner from "../components/LoadingSpinner";
import StatusBanner from "../components/StatusBanner";
import EventSettingsForm from "../components/analytics/EventSettingsForm";
import HostSidebar from "../components/analytics/HostSidebar";
import UserAvatar from "../components/profile/UserAvatar";
import SeatAvailabilityWidget from "../components/seats/SeatAvailabilityWidget";
import { useAuth } from "../context/AuthContext";
import { applyImageFallback, getCategoryTheme, resolveEventImageUrl } from "../utils/eventMedia";
import {
  formatEventDate,
  formatINR,
  formatShortDate,
  isPastEvent,
} from "../utils/formatters";

function getTimeGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 17) return "Good Afternoon";
  return "Good Evening";
}

export default function HostedEventDetailPage({ initialSection = "dashboard" }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [event, setEvent] = useState(null);
  const [hostedEvents, setHostedEvents] = useState([]);
  const [activeSection, setActiveSection] = useState(initialSection);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [seatsInput, setSeatsInput] = useState("10");
  const [addingSeats, setAddingSeats] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setActiveSection(initialSection);
  }, [initialSection]);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [detailResult, listResult] = await Promise.allSettled([
        eventsApi.getHostedById(id),
        eventsApi.listHostedMine(),
      ]);

      if (detailResult.status === "rejected") {
        throw detailResult.reason;
      }

      const detailData = detailResult.value;
      setEvent(detailData);
      if (listResult.status === "fulfilled" && Array.isArray(listResult.value) && listResult.value.length > 0) {
        setHostedEvents(listResult.value);
      } else {
        setHostedEvents(detailData ? [detailData] : []);
      }
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to load event analytics."));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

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
      await loadAnalytics();
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to add seats."));
    } finally {
      setAddingSeats(false);
    }
  };

  const handleConfirmDelete = async () => {
    setDeleting(true);
    setError("");
    try {
      await eventsApi.removeHosted(id);
      setDeleteDialogOpen(false);
      navigate("/hosted-events", {
        state: { createdMessage: `Event '${event?.name}' has been deleted.` },
      });
    } catch (err) {
      setDeleteDialogOpen(false);
      setError(extractErrorMessage(err, "Unable to delete this event."));
    } finally {
      setDeleting(false);
    }
  };

  const bookings = useMemo(
    () => (Array.isArray(event?.bookings) ? event.bookings : []),
    [event]
  );

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return bookings;
    return bookings.filter(
      (booking) =>
        booking.attendee_name?.toLowerCase().includes(q) ||
        `order #${booking.id}`.includes(q) ||
        booking.status?.toLowerCase().includes(q)
    );
  }, [bookings, searchQuery]);

  const confirmedBookings = useMemo(
    () => bookings.filter((b) => b.status === "CONFIRMED"),
    [bookings]
  );

  const cancelledCount = useMemo(
    () => bookings.filter((b) => b.status === "CANCELLED").length,
    [bookings]
  );

  const todayBookingsCount = useMemo(() => {
    const todayKey = new Date().toISOString().slice(0, 10);
    return bookings.filter((b) => String(b.booked_at || "").slice(0, 10) === todayKey).length;
  }, [bookings]);

  const firstName = (user?.full_name || "Host").split(/\s+/)[0];

  if (loading) {
    return (
      <div className="flex min-h-screen bg-[#f4f5fb] text-slate-900">
        <HostSidebar activeSection={activeSection} onSelectSection={setActiveSection} />
        <div className="flex-1 p-8">
          <LoadingSpinner label="Loading event analytics..." />
        </div>
      </div>
    );
  }

  if (error && !event) {
    return (
      <div className="flex min-h-screen bg-[#f4f5fb] text-slate-900">
        <HostSidebar activeSection={activeSection} onSelectSection={setActiveSection} />
        <div className="flex-1 p-6 sm:p-10">
          <StatusBanner type="error" message={error} />
          <Link
            to="/hosted-events"
            className="mt-4 inline-block text-sm font-semibold text-violet-700 hover:underline"
          >
            &larr; Back to My Hosted Events
          </Link>
        </div>
      </div>
    );
  }

  if (!event) return null;

  const theme = getCategoryTheme(event.category);
  const totalSeats = event.total_seats ?? event.available_seats;
  const occupancyPct =
    totalSeats > 0 ? Math.min(100, Math.round((event.tickets_sold / totalSeats) * 100)) : 0;
  const started = isPastEvent(event.event_datetime);
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.venue)}`;

  const scheduleMilestones = [
    {
      label: `${formatEventDate(event.event_datetime)} — Event Start`,
      detail: event.venue,
      dotClass: "bg-violet-600",
    },
    ...(event.end_datetime
      ? [
          {
            label: `${formatEventDate(event.end_datetime)} — Event End`,
            detail: "Scheduled closing time",
            dotClass: "bg-orange-500",
          },
        ]
      : []),
    ...bookings.slice(0, 2).map((b) => ({
      label: `${formatEventDate(b.booked_at)} — Order #${b.id}`,
      detail: `${b.attendee_name} (${b.ticket_count} seat(s) • ${b.status})`,
      dotClass: b.status === "CONFIRMED" ? "bg-emerald-500" : "bg-slate-400",
    })),
  ];

  return (
    <div className="flex min-h-screen bg-[#f4f5fb] pb-16 text-slate-900 lg:pb-0">
      <HostSidebar activeSection={activeSection} onSelectSection={setActiveSection} />

      <div className="min-w-0 flex-1">
        {/* Top Greeting & Search Header */}
        <header className="border-b border-slate-200 bg-white px-4 py-3.5 sm:px-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-lg font-extrabold text-slate-900 sm:text-xl">
              {getTimeGreeting()}, {firstName}!
            </h1>

            <div className="flex flex-1 items-center justify-end gap-3 min-w-[240px]">
              <div className="flex w-full max-w-xs items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 focus-within:border-violet-500 focus-within:bg-white">
                <svg
                  viewBox="0 0 20 20"
                  className="mr-2 h-4 w-4 shrink-0 text-slate-400"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <circle cx="9" cy="9" r="6" />
                  <path d="m14 14 3.5 3.5" strokeLinecap="round" />
                </svg>
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search events, bookings, attendees..."
                  aria-label="Search events, bookings, attendees"
                  className="w-full bg-transparent text-xs text-slate-800 placeholder-slate-400 focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={() => setActiveSection("ticket-sales")}
                aria-label="View ticket sales activity"
                className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100 hover:text-violet-700"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" strokeLinecap="round" />
                </svg>
              </button>

              <Link
                to="/account"
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1 hover:bg-slate-50"
              >
                <UserAvatar fullName={user?.full_name} size="sm" />
                <div className="hidden text-left leading-tight sm:block">
                  <p className="text-xs font-bold text-slate-900">{user?.full_name}</p>
                  <p className="text-[10px] text-slate-500">Host</p>
                </div>
              </Link>
            </div>
          </div>
        </header>

        {/* Dashboard Body */}
        <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
          <div className="space-y-2">
            <StatusBanner type="error" message={error} onDismiss={() => setError("")} />
            <StatusBanner type="success" message={success} onDismiss={() => setSuccess("")} />
          </div>

          {activeSection === "settings" ? (
            <EventSettingsForm
              event={event}
              onCancel={() => setActiveSection("dashboard")}
              onSaved={async (msg) => {
                setSuccess(msg);
                setActiveSection("dashboard");
                await loadAnalytics();
              }}
            />
          ) : activeSection === "attendees" ? (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">
                  Attendees &amp; Check-in Roster
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveSection("dashboard")}
                  className="text-xs font-semibold text-violet-700 hover:underline"
                >
                  Back to Dashboard
                </button>
              </div>
              {confirmedBookings.length === 0 ? (
                <p className="text-xs text-slate-500">No confirmed attendees yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100 text-xs">
                  {confirmedBookings.map((booking) => (
                    <li key={booking.id} className="flex items-center justify-between py-3">
                      <div>
                        <p className="font-bold text-slate-900">{booking.attendee_name}</p>
                        <p className="text-slate-500">
                          Order #{booking.id} &bull; {formatEventDate(booking.booked_at)}
                        </p>
                      </div>
                      <span className="rounded-full bg-emerald-100 px-2.5 py-1 font-semibold text-emerald-800">
                        {booking.ticket_count} ticket(s) &bull; Confirmed
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : activeSection === "payouts" ? (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">
                  Payouts &amp; Revenue Breakdown
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveSection("dashboard")}
                  className="text-xs font-semibold text-violet-700 hover:underline"
                >
                  Back to Dashboard
                </button>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="text-slate-500">Confirmed Bookings</p>
                  <p className="mt-1 text-xl font-extrabold text-slate-900">
                    {event.confirmed_bookings_count}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="text-slate-500">Tickets Sold</p>
                  <p className="mt-1 text-xl font-extrabold text-slate-900">
                    {event.tickets_sold}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="text-slate-500">Available Seats</p>
                  <p className="mt-1 text-xl font-extrabold text-violet-700">
                    {event.available_seats}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="text-slate-500">Confirmed Booking Total</p>
                  <p className="mt-1 text-xl font-extrabold text-emerald-700">
                    {formatINR(event.total_revenue)}
                  </p>
                </div>
              </div>
              <p className="mt-3 text-[11px] text-slate-500">
                Revenue reflects confirmed booking totals recorded in PostgreSQL (`total_amount`); no separate external payment gateway transactions are stored.
              </p>
            </section>
          ) : activeSection === "support" ? (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-2 text-xs text-slate-600">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">Host Help &amp; Support</h2>
                <button
                  type="button"
                  onClick={() => setActiveSection("dashboard")}
                  className="font-semibold text-violet-700 hover:underline"
                >
                  Back to Dashboard
                </button>
              </div>
              <p>
                Events with existing booking records cannot be deleted to preserve attendee ticket history.
              </p>
              <p>
                Need host assistance? Contact{" "}
                <a href="mailto:rayyanjuraidkhan@gmail.com" className="font-semibold text-violet-700 underline">
                  rayyanjuraidkhan@gmail.com
                </a>
                .
              </p>
            </section>
          ) : (
            <>
              {/* Top 3 Gradient KPI Cards */}
              {activeSection === "dashboard" && (
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="rounded-2xl bg-gradient-to-r from-[#6d17ff] via-[#b832a8] to-[#f25c3b] p-5 text-white shadow-sm">
                    <div className="flex items-center justify-between text-xs font-medium text-white/90">
                      <span>Total Ticket Revenue</span>
                      <span aria-hidden="true">&#127915;</span>
                    </div>
                    <p className="mt-2 text-2xl font-extrabold sm:text-3xl">
                      {formatINR(event.total_revenue)}
                    </p>
                    <p className="mt-1.5 text-[11px] text-white/90">
                      From {event.confirmed_bookings_count} confirmed booking(s)
                    </p>
                  </div>

                  <div className="rounded-2xl bg-gradient-to-r from-[#f25c3b] via-[#e93b77] to-[#b325c6] p-5 text-white shadow-sm">
                    <div className="flex items-center justify-between text-xs font-medium text-white/90">
                      <span>Tickets Sold</span>
                      <span aria-hidden="true">&#128197;</span>
                    </div>
                    <p className="mt-2 text-2xl font-extrabold sm:text-3xl">
                      {event.tickets_sold}
                    </p>
                    <p className="mt-1.5 text-[11px] text-white/90">
                      {todayBookingsCount} booked today &bull; {cancelledCount} cancelled
                    </p>
                  </div>

                  <div className="rounded-2xl bg-gradient-to-r from-[#3b0b82] via-[#5b1ab8] to-[#7c3aed] p-5 text-white shadow-sm">
                    <div className="flex items-center justify-between text-xs font-medium text-white/90">
                      <span>Seat Occupancy</span>
                      <span aria-hidden="true">&#128186;</span>
                    </div>
                    <p className="mt-2 text-2xl font-extrabold sm:text-3xl">
                      <span>{occupancyPct}%</span>{" "}
                      <span className="text-sm font-medium text-white/80">/ {totalSeats}</span>
                    </p>
                    <p className="mt-1.5 text-[11px] text-white/90">
                      {event.available_seats} seats available across {hostedEvents.length || 1} event(s)
                    </p>
                  </div>
                </div>
              )}

              {/* Middle Row: Active Events + Event Overview/Management with Delete after Booking Timing */}
              {activeSection === "dashboard" && (
                <div className="grid gap-5 lg:grid-cols-12">
                  {/* Active Events */}
                  <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-6">
                    <div className="mb-3.5 flex items-center justify-between">
                      <h2 className="text-sm font-bold text-slate-900 sm:text-base">
                        Active Events
                      </h2>
                      <Link
                        to="/hosted-events"
                        className="text-xs font-semibold text-violet-700 hover:underline"
                      >
                        View All
                      </Link>
                    </div>

                    <div className="space-y-2.5">
                      {hostedEvents.slice(0, 4).map((item) => {
                        const itemTheme = getCategoryTheme(item.category);
                        const itemEnded = isPastEvent(item.event_datetime);
                        const isSelected = item.id === event.id;
                        return (
                          <Link
                            key={item.id}
                            to={`/hosted-events/${item.id}`}
                            className={`flex items-center justify-between gap-3 rounded-xl border p-2.5 transition ${
                              isSelected
                                ? "border-violet-300 bg-violet-50/40"
                                : "border-slate-100 bg-white hover:bg-slate-50"
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <img
                                src={resolveEventImageUrl(item.banner_image, item.category)}
                                alt={item.name}
                                className="h-11 w-14 shrink-0 rounded-lg object-cover"
                                onError={(e) => applyImageFallback(e, item.category)}
                              />
                              <div className="min-w-0">
                                <p className="truncate text-xs font-bold text-slate-900">
                                  {item.name}
                                </p>
                                <p className="truncate text-[11px] text-slate-500">
                                  <span className="rounded bg-violet-100 px-1.5 py-0.5 font-semibold text-violet-800">
                                    {itemTheme.label}
                                  </span>{" "}
                                  &bull; {formatShortDate(item.event_datetime)}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                itemEnded
                                  ? "bg-slate-100 text-slate-600"
                                  : "bg-emerald-100 text-emerald-700"
                              }`}
                            >
                              {itemEnded ? "Ended" : "Active"}
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  </section>

                  {/* Selected Event Venue, Booking Timing & Delete Action */}
                  <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-6">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="truncate text-base font-extrabold text-slate-900">
                          {event.name}
                        </h2>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {event.venue} &bull; {formatINR(event.ticket_price)} per ticket
                        </p>
                      </div>

                      <a
                        href={mapUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={`View ${event.venue} on map`}
                        className="relative flex h-14 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-[#eef4f8]"
                      >
                        <svg viewBox="0 0 120 70" className="h-full w-full" aria-hidden="true">
                          <rect width="120" height="70" fill="#eef4f8" />
                          <path d="M0 24 L120 14 M0 48 L120 56 M40 0 L32 70 M86 0 L94 70" stroke="#ffffff" strokeWidth="4" />
                        </svg>
                        <span className="absolute flex h-6 w-6 items-center justify-center rounded-full bg-[#f25c3b] text-[10px] text-white shadow">
                          &#9679;
                        </span>
                      </a>
                    </div>

                    {/* Ticket Booking Timing Information */}
                    <div
                      data-testid="ticket-booking-timing"
                      className="mt-3.5 flex flex-col justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1 text-xs">
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            started
                              ? "bg-slate-200 text-slate-700"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {started ? "Booking Window Closed" : "Bookings Open"}
                        </span>
                        <p className="font-semibold text-slate-800">
                          Starts: {formatEventDate(event.event_datetime)}
                        </p>
                        {event.end_datetime && (
                          <p className="text-[11px] text-slate-500">
                            Ends: {formatEventDate(event.end_datetime)}
                          </p>
                        )}
                      </div>

                      <img
                        src={event.banner_image || theme.image}
                        alt={event.name}
                        className="h-14 w-24 shrink-0 rounded-lg object-cover"
                        onError={(e) => {
                          e.currentTarget.src = theme.image;
                        }}
                      />
                    </div>

                    {/* Management Actions IMMEDIATELY after Ticket Booking Timing */}
                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-3.5">
                      <form onSubmit={handleAddSeats} className="flex items-center gap-2">
                        <label htmlFor="add-seats-inline" className="sr-only">
                          Additional Seats
                        </label>
                        <input
                          id="add-seats-inline"
                          type="number"
                          min="1"
                          step="1"
                          value={seatsInput}
                          onChange={(e) => setSeatsInput(e.target.value)}
                          className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={addingSeats}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                        >
                          {addingSeats ? "Adding..." : "+ Add Seats"}
                        </button>
                      </form>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveSection("settings")}
                          className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-100"
                        >
                          Edit Settings
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteDialogOpen(true)}
                          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          Delete Event
                        </button>
                      </div>
                    </div>
                  </section>
                </div>
              )}

              {event.seat_availability && (
                <div className="grid gap-5 lg:grid-cols-12">
                  <div className="lg:col-span-4">
                    <SeatAvailabilityWidget availability={event.seat_availability} />
                  </div>
                </div>
              )}

              {/* Bottom Row: Recent Ticket Bookings Table + Schedule & Activity */}
              <div className="grid gap-5 lg:grid-cols-12">
                <section
                  className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs ${
                    activeSection === "dashboard" ? "lg:col-span-8" : "lg:col-span-12"
                  }`}
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-sm font-bold text-slate-900 sm:text-base">
                      Recent Ticket Bookings
                    </h2>
                    <Link
                      to="/list-event"
                      className="rounded-xl bg-[#f25c3b] px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-[#e04c2c]"
                    >
                      + Create Event
                    </Link>
                  </div>

                  {filteredBookings.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-500">
                      No matching ticket bookings found.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                          <tr>
                            <th className="py-2 pr-4">Attendee</th>
                            <th className="py-2 pr-4">Event &amp; Pass</th>
                            <th className="py-2 pr-4">Date / Time</th>
                            <th className="py-2 pr-4">Seats</th>
                            <th className="py-2 pr-4">Amount</th>
                            <th className="py-2">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredBookings.map((booking) => (
                            <tr key={booking.id}>
                              <td className="py-3 pr-4">
                                <p className="font-bold text-slate-900">{booking.attendee_name}</p>
                                <p className="font-mono text-[10px] text-slate-400">
                                  Order #{booking.id}
                                </p>
                              </td>
                              <td className="py-3 pr-4">
                                <p className="font-semibold text-slate-800">{event.name}</p>
                                <p className="text-[11px] text-slate-400">{event.event_code}</p>
                              </td>
                              <td className="py-3 pr-4 text-slate-600">
                                {formatEventDate(booking.booked_at)}
                              </td>
                              <td className="py-3 pr-4 font-semibold text-slate-800">
                                <p>{booking.ticket_count}</p>
                                {Array.isArray(booking.seats) && booking.seats.length > 0 && (
                                  <p className="mt-0.5 text-[11px] font-medium text-violet-700">
                                    {booking.seats
                                      .map((s) => `${s.section_name}: Row ${s.row_label}, Seat ${s.seat_number}`)
                                      .join("; ")}
                                  </p>
                                )}
                              </td>
                              <td className="py-3 pr-4 font-bold text-slate-900">
                                {formatINR(booking.total_amount)}
                              </td>
                              <td className="py-3">
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                    booking.status === "CONFIRMED"
                                      ? "bg-emerald-100 text-emerald-700"
                                      : "bg-amber-100 text-amber-800"
                                  }`}
                                >
                                  {booking.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                {activeSection === "dashboard" && (
                  <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-4">
                    <h2 className="text-sm font-bold text-slate-900 sm:text-base">
                      Event Schedule &amp; Activity
                    </h2>
                    <div className="mt-4 space-y-3.5">
                      {scheduleMilestones.map((item, idx) => (
                        <div key={idx} className="flex items-start gap-2.5 text-xs">
                          <span
                            className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.dotClass}`}
                          />
                          <div>
                            <p className="font-semibold text-slate-800">{item.label}</p>
                            <p className="text-[11px] text-slate-500">{item.detail}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      {deleteDialogOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-event-title"
          className="onshow-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4"
        >
          <div className="onshow-modal-in w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h2 id="delete-event-title" className="text-lg font-extrabold text-slate-900">
              Confirm Event Deletion
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
              Are you sure you want to delete <strong>{event.name}</strong> ({event.event_code})?
              Events with existing booking records cannot be deleted.
            </p>

            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteDialogOpen(false)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {deleting ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
