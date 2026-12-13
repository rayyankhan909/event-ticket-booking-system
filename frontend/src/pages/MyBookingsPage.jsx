import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { extractErrorMessage } from "../api/axiosClient";
import { bookingsApi } from "../api/bookingsApi";
import BookingQrCode from "../components/BookingQrCode";
import LoadingSpinner from "../components/LoadingSpinner";
import StatusBanner from "../components/StatusBanner";
import HomeFooter from "../components/homepage/HomeFooter";
import HomeHeader from "../components/homepage/HomeHeader";
import UserAvatar from "../components/profile/UserAvatar";
import { useAuth } from "../context/AuthContext";
import { applyImageFallback, getCategoryTheme, resolveEventImageUrl } from "../utils/eventMedia";
import {
  formatEventDate,
  formatINR,
  formatShortDate,
  isPastEvent,
} from "../utils/formatters";

function toGoogleCalendarTimestamp(isoString) {
  if (!isoString) return "";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function buildCalendarUrl(booking) {
  const evt = booking?.event;
  if (!evt) return "#";
  const start = toGoogleCalendarTimestamp(evt.event_datetime);
  const fallbackEnd = new Date(new Date(evt.event_datetime).getTime() + 3 * 3600 * 1000).toISOString();
  const end = toGoogleCalendarTimestamp(evt.end_datetime || fallbackEnd);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: evt.name,
    dates: `${start}/${end}`,
    location: evt.venue || "",
    details: `OnShow Booking Reference: ${booking.booking_reference || `#${booking.id}`}`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export default function MyBookingsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedBookingId = Number(searchParams.get("booking"));

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("upcoming");
  const [selectedId, setSelectedId] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);
  const [eTicketBooking, setETicketBooking] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCity, setSelectedCity] = useState("New Delhi");
  const [language, setLanguage] = useState("EN");

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await bookingsApi.listMine();
      setBookings(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load your tickets."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  useEffect(() => {
    if (!requestedBookingId || bookings.length === 0) return;
    const matched = bookings.find((b) => b.id === requestedBookingId);
    if (!matched) return;
    setSelectedId(matched.id);
    setActiveTab(isPastEvent(matched.event?.event_datetime) ? "past" : "upcoming");
  }, [requestedBookingId, bookings]);

  const upcomingBookings = useMemo(
    () => bookings.filter((b) => !isPastEvent(b.event?.event_datetime)),
    [bookings]
  );

  const pastBookings = useMemo(
    () => bookings.filter((b) => isPastEvent(b.event?.event_datetime)),
    [bookings]
  );

  const visibleBookings = activeTab === "past" ? pastBookings : upcomingBookings;

  const selectedBooking = useMemo(() => {
    if (visibleBookings.length === 0) return null;
    return visibleBookings.find((b) => b.id === selectedId) || visibleBookings[0];
  }, [visibleBookings, selectedId]);

  const hasConfirmedUpcoming = useMemo(
    () => upcomingBookings.some((b) => b.status === "CONFIRMED"),
    [upcomingBookings]
  );

  const handleCancel = async (bookingId) => {
    setCancellingId(bookingId);
    setError("");
    setSuccess("");
    try {
      const updated = await bookingsApi.cancel(bookingId);
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? updated : b)));
      setSuccess(`Booking #${bookingId} was cancelled and seats were restored.`);
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to cancel booking."));
    } finally {
      setCancellingId(null);
    }
  };

  const handleDownloadPdf = async (booking) => {
    const ref = booking.booking_reference || `ON${String(booking.id).padStart(9, "0")}`;
    setDownloadingId(booking.id);
    setError("");
    setSuccess("");
    try {
      await bookingsApi.downloadPdf(booking.id, ref);
      setSuccess(`Downloaded PDF ticket (${ref}).`);
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to download ticket PDF."));
    } finally {
      setDownloadingId(null);
    }
  };

  const handleShareTicket = async (booking) => {
    const ref = booking.booking_reference || `#${booking.id}`;
    const eventUrl = booking.event?.id
      ? `${window.location.origin}/events/${booking.event.id}`
      : window.location.href;
    const shareText = `${booking.event?.name || "OnShow Event"} (${booking.event?.venue || ""}) • Booking ID: ${ref} • ${eventUrl}`;

    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({
          title: `${booking.event?.name || "OnShow"} Ticket`,
          text: shareText,
          url: eventUrl,
        });
        setSuccess("Ticket details shared.");
        return;
      }
    } catch (err) {
      if (err?.name === "AbortError") return;
    }

    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
        setSuccess("Ticket link and booking ID copied to clipboard.");
        return;
      }
    } catch {
      // Fallback notice below.
    }

    setSuccess(`Share Reference: ${ref} (${eventUrl})`);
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

  const selectedTheme = selectedBooking ? getCategoryTheme(selectedBooking.event?.category) : null;
  const selectedRef = selectedBooking
    ? selectedBooking.booking_reference || `#${selectedBooking.id}`
    : "";
  const selectedMapUrl = selectedBooking?.event?.venue
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(selectedBooking.event.venue)}`
    : "#";

  return (
    <div className="flex min-h-screen flex-col bg-[#f6f6fb] text-slate-900">
      <HomeHeader {...headerProps} />

      <div className="mx-auto w-full max-w-6xl flex-1 px-4 pb-12 pt-5 sm:px-6">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
          <Link to="/" className="font-medium hover:text-violet-700">
            Home
          </Link>
          <span aria-hidden="true">&rsaquo;</span>
          <Link to="/account" className="font-medium hover:text-violet-700">
            My Account
          </Link>
          <span aria-hidden="true">&rsaquo;</span>
          <span className="font-semibold text-slate-800">My Tickets</span>
        </nav>

        {/* Welcome Header & Account Tabs Card */}
        <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className="flex flex-wrap items-center gap-3 px-5 py-4">
            <UserAvatar fullName={user?.full_name} size="md" />
            <p className="text-xs sm:text-sm">
              <strong className="font-bold text-slate-900">
                Welcome back, {user?.full_name || "Guest"}
              </strong>{" "}
              {user?.email && <span className="text-slate-500">&bull; {user.email}</span>}
            </p>
          </div>

          <div className="flex flex-wrap gap-5 border-t border-slate-100 px-5 text-xs font-semibold sm:text-sm">
            <button
              type="button"
              onClick={() => {
                setActiveTab("upcoming");
                setSelectedId(null);
              }}
              className={`border-b-2 py-3 transition ${
                activeTab === "upcoming"
                  ? "border-violet-700 text-violet-800"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              Upcoming Tickets ({upcomingBookings.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("past");
                setSelectedId(null);
              }}
              className={`border-b-2 py-3 transition ${
                activeTab === "past"
                  ? "border-violet-700 text-violet-800"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              Past Bookings ({pastBookings.length})
            </button>
            <Link
              to="/account?tab=wishlist"
              className="border-b-2 border-transparent py-3 text-slate-500 hover:text-slate-800"
            >
              Saved Events
            </Link>
            <Link
              to="/account?tab=profile"
              className="border-b-2 border-transparent py-3 text-slate-500 hover:text-slate-800"
            >
              My Account &amp; Profile
            </Link>
            <Link
              to="/account?tab=support"
              className="border-b-2 border-transparent py-3 text-slate-500 hover:text-slate-800"
            >
              Help &amp; Support
            </Link>
          </div>
        </div>

        {/* Feedback Banners */}
        <div className="mt-4 space-y-2">
          <StatusBanner type="error" message={error} onDismiss={() => setError("")} />
          <StatusBanner type="success" message={success} onDismiss={() => setSuccess("")} />
        </div>

        {loading ? (
          <div className="mt-8">
            <LoadingSpinner label="Loading your tickets..." />
          </div>
        ) : visibleBookings.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center shadow-2xs">
            <p className="text-base font-bold text-slate-800">
              {activeTab === "past"
                ? "You have no past bookings yet."
                : "You have no upcoming tickets yet."}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Discover live concerts, sports, comedy shows, and conferences across India.
            </p>
            <Link
              to="/events"
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#f25c3b] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#e04c2c]"
            >
              Explore Events &rarr;
            </Link>
          </div>
        ) : (
          <div className="mt-5 grid gap-6 lg:grid-cols-12">
            {/* Left Main Tickets & Venue Column */}
            <div className="space-y-5 lg:col-span-8">
              {activeTab === "upcoming" && hasConfirmedUpcoming && (
                <div className="rounded-xl border border-violet-200 bg-gradient-to-r from-violet-50 to-indigo-50 px-4 py-3 text-xs font-semibold text-violet-900 sm:text-sm">
                  &#127881; Booking Confirmed! Your tickets are ready.
                </div>
              )}

              {visibleBookings.map((booking) => {
                const isConfirmed = booking.status === "CONFIRMED";
                const eventStarted = isPastEvent(booking.event?.event_datetime);
                const canCancel = isConfirmed && !eventStarted;
                const theme = getCategoryTheme(booking.event?.category);
                const ref = booking.booking_reference || `ON${String(booking.id).padStart(9, "0")}`;
                const bannerImg = resolveEventImageUrl(
                  booking.event?.banner_image,
                  booking.event?.category
                );
                const isSelected = selectedBooking?.id === booking.id;

                return (
                  <article
                    key={booking.id}
                    onClick={() => setSelectedId(booking.id)}
                    className={`overflow-hidden rounded-2xl border bg-white shadow-sm transition ${
                      isSelected ? "border-violet-300 ring-1 ring-violet-200" : "border-slate-200"
                    }`}
                  >
                    <div className="flex flex-col md:flex-row">
                      {/* Left Ticket Pass Body */}
                      <div className="flex-1 p-5">
                        <div className="flex flex-wrap items-start gap-4">
                          <img
                            src={bannerImg}
                            alt={booking.event?.name || "Event"}
                            className="h-20 w-32 shrink-0 rounded-xl object-cover shadow-2xs"
                            onError={(e) => applyImageFallback(e, booking.event?.category)}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                  isConfirmed
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-slate-200 text-slate-700"
                                }`}
                              >
                                {booking.status}
                              </span>
                              <span className="font-mono text-[11px] text-slate-400">
                                {booking.event?.event_code}
                              </span>
                            </div>
                            <h2 className="mt-1 text-base font-extrabold text-slate-900 sm:text-lg">
                              {booking.event?.name}
                            </h2>
                            <p className="mt-0.5 text-xs text-slate-600">
                              {booking.event?.venue} &bull;{" "}
                              {formatEventDate(booking.event?.event_datetime)}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              Booked on {formatShortDate(booking.booked_at)}
                            </p>
                            {Array.isArray(booking.seats) && booking.seats.length > 0 && (
                              <p className="mt-1.5 text-xs font-semibold text-violet-800">
                                Seats:{" "}
                                {booking.seats
                                  .map(
                                    (s) =>
                                      `${s.section_name} • Row ${s.row_label}, Seat ${s.seat_number}`
                                  )
                                  .join(" | ")}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="my-4 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 text-xs sm:grid-cols-4">
                          <div>
                            <p className="text-[11px] text-slate-500">Attendee</p>
                            <p className="mt-0.5 font-bold text-slate-900">
                              {user?.full_name || "Guest"}
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] text-slate-500">Booking ID</p>
                            <p className="mt-0.5 font-mono font-bold text-slate-900">{ref}</p>
                          </div>
                          <div>
                            <p className="text-[11px] text-slate-500">Ticket Type</p>
                            <p className="mt-0.5 font-bold text-slate-900">
                              {theme.label} ({booking.ticket_count}{" "}
                              {booking.ticket_count === 1 ? "Ticket" : "Tickets"})
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] text-slate-500">Total Paid</p>
                            <p className="mt-0.5 font-extrabold text-slate-900">
                              {formatINR(booking.total_amount)}
                            </p>
                          </div>
                        </div>

                        {/* Ticket Action Buttons matching Reference */}
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {isConfirmed && (
                            <>
                              <button
                                type="button"
                                disabled={downloadingId === booking.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDownloadPdf(booking);
                                }}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-[#f25c3b] px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#e04c2c] disabled:opacity-60"
                              >
                                <span>
                                  {downloadingId === booking.id
                                    ? "Preparing PDF..."
                                    : "Download PDF Ticket"}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setETicketBooking(booking);
                                }}
                                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                View E-Ticket
                              </button>

                              <a
                                href={buildCalendarUrl(booking)}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                Add to Calendar
                              </a>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleShareTicket(booking);
                                }}
                                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                Share Ticket
                              </button>
                            </>
                          )}

                          {canCancel && (
                            <button
                              type="button"
                              disabled={cancellingId === booking.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCancel(booking.id);
                              }}
                              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                            >
                              {cancellingId === booking.id ? "Cancelling..." : "Cancel Booking"}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Perforated QR Stub */}
                      <div className="flex flex-col items-center justify-center border-t border-dashed border-slate-200 bg-slate-50/60 p-5 text-center md:w-52 md:border-l md:border-t-0">
                        {isConfirmed ? (
                          <BookingQrCode value={ref} size={116} />
                        ) : (
                          <div className="flex h-28 w-28 items-center justify-center rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-400">
                            CANCELLED
                          </div>
                        )}
                        <p className="mt-2.5 text-[11px] font-medium text-slate-500">
                          Booking Reference
                        </p>
                        <p className="font-mono text-xs font-extrabold text-slate-900">{ref}</p>
                        <p className="mt-0.5 text-[10px] text-slate-400">
                          {isConfirmed ? "Scan at entry gate" : "Booking cancelled"}
                        </p>
                      </div>
                    </div>
                  </article>
                );
              })}

              {/* Event Venue & Guidelines Card */}
              {selectedBooking && (
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                  <h2 className="text-sm font-extrabold text-slate-900 sm:text-base">
                    Event Venue &amp; Guidelines
                  </h2>

                  <div className="mt-3.5 flex flex-col gap-4 sm:flex-row sm:items-start">
                    <div
                      data-testid="ticket-venue-map"
                      className="relative flex h-32 w-full shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-[#eef4f8] sm:w-52"
                    >
                      <svg viewBox="0 0 200 120" className="h-full w-full" aria-hidden="true">
                        <rect width="200" height="120" fill="#eef4f8" />
                        <path
                          d="M0 36 L200 22 M0 78 L200 92 M58 0 L42 120 M138 0 L152 120"
                          stroke="#ffffff"
                          strokeWidth="6"
                        />
                        <rect x="64" y="44" width="38" height="22" rx="4" fill="#d9efe2" />
                      </svg>
                      <span className="absolute flex h-9 w-9 items-center justify-center rounded-full bg-[#f25c3b] text-white shadow-md">
                        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
                          <path d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5Z" />
                        </svg>
                      </span>
                    </div>

                    <div className="space-y-2 text-xs text-slate-600">
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          {selectedBooking.event?.venue}
                        </p>
                        <a
                          href={selectedMapUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-violet-700 hover:underline"
                        >
                          View on Map
                        </a>
                      </div>
                      <div>
                        <p className="font-bold text-slate-800">Entry Guidelines</p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                          Present your digital E-Ticket PDF or QR Booking Reference ({selectedRef}) at the entry gate.
                        </p>
                      </div>
                      <div>
                        <p className="font-bold text-slate-800">Cancellation Policy</p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                          Confirmed bookings can only be cancelled by the ticket holder before the event starts. Seats are restored automatically upon cancellation.
                        </p>
                      </div>
                    </div>
                  </div>
                </section>
              )}
            </div>

            {/* Right Sidebar: Order Receipt Summary & Help */}
            {selectedBooking && (
              <aside className="space-y-5 lg:col-span-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                  <h2 className="text-base font-extrabold text-slate-900">Order Receipt Summary</h2>

                  <div className="mt-4 space-y-2.5 text-xs">
                    <div>
                      <p className="text-slate-500">Event Type</p>
                      <p className="mt-0.5 font-semibold text-slate-900">
                        {selectedTheme?.label}
                      </p>
                    </div>

                    <div className="flex justify-between pt-2 text-slate-700">
                      <span>
                        Tickets ({selectedBooking.ticket_count} &times;{" "}
                        {formatINR(selectedBooking.price_per_ticket)})
                      </span>
                      <span className="font-bold text-slate-900">
                        {formatINR(selectedBooking.total_amount)}
                      </span>
                    </div>

                    <div className="flex justify-between text-slate-600">
                      <span>Booking Reference</span>
                      <span className="font-mono font-bold text-slate-900">{selectedRef}</span>
                    </div>

                    <div className="flex justify-between border-t border-slate-100 pt-3 text-sm">
                      <span className="font-bold text-slate-900">Total Paid</span>
                      <span className="font-extrabold text-slate-900">
                        {formatINR(selectedBooking.total_amount)}
                      </span>
                    </div>

                    <div className="flex justify-between pt-1 text-slate-600">
                      <span>Date of Booking</span>
                      <span className="font-semibold text-slate-900">
                        {formatShortDate(selectedBooking.booked_at)}
                      </span>
                    </div>

                    <div className="flex justify-between text-slate-600">
                      <span>Booking Status</span>
                      <span className="font-semibold text-slate-900">{selectedBooking.status}</span>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs shadow-2xs">
                  <p className="font-bold text-slate-800">Need help with this booking?</p>
                  <div className="mt-2 flex flex-wrap gap-4 font-semibold text-violet-700">
                    <a href="mailto:rayyanjuraidkhan@gmail.com" className="hover:underline">
                      Contact Support
                    </a>
                    <Link to="/account?tab=support" className="hover:underline">
                      Refund Policy
                    </Link>
                  </div>
                </div>
              </aside>
            )}
          </div>
        )}
      </div>

      {/* View E-Ticket Modal */}
      {eTicketBooking && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="eticket-modal-title"
          className="onshow-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="onshow-modal-in w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="bg-gradient-to-r from-[#5b21b6] via-[#7c3aed] to-[#f25c3b] px-6 py-4 text-white">
              <div className="flex items-center justify-between">
                <h2 id="eticket-modal-title" className="text-base font-extrabold">
                  Official OnShow E-Ticket
                </h2>
                <button
                  type="button"
                  onClick={() => setETicketBooking(null)}
                  className="rounded-lg bg-white/15 px-2.5 py-1 text-xs font-semibold hover:bg-white/25"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="space-y-4 p-6 text-center">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  {eTicketBooking.event?.name}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {eTicketBooking.event?.venue} &bull;{" "}
                  {formatEventDate(eTicketBooking.event?.event_datetime)}
                </p>
              </div>

              <div className="flex justify-center">
                <BookingQrCode
                  value={eTicketBooking.booking_reference || `ON-${eTicketBooking.id}`}
                  size={156}
                />
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
                <p>
                  Booking Reference:{" "}
                  <strong className="font-mono text-slate-900">
                    {eTicketBooking.booking_reference || `#${eTicketBooking.id}`}
                  </strong>
                </p>
                <p>
                  Attendee: <strong>{user?.full_name}</strong> &bull; Tickets:{" "}
                  <strong>{eTicketBooking.ticket_count}</strong>
                </p>
                {Array.isArray(eTicketBooking.seats) && eTicketBooking.seats.length > 0 && (
                  <p className="font-semibold text-violet-800">
                    Assigned Seats:{" "}
                    {eTicketBooking.seats
                      .map((s) => `${s.section_name} Row ${s.row_label}-${s.seat_number}`)
                      .join(", ")}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleDownloadPdf(eTicketBooking)}
                className="w-full rounded-xl bg-[#f25c3b] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#e04c2c]"
              >
                Download PDF Ticket
              </button>
            </div>
          </div>
        </div>
      )}

      <HomeFooter {...footerProps} />
    </div>
  );
}
