import { startTransition, useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { extractErrorMessage } from "../api/axiosClient";
import { bookingsApi } from "../api/bookingsApi";
import { eventsApi } from "../api/eventsApi";
import LoadingSpinner from "../components/LoadingSpinner";
import StatusBanner from "../components/StatusBanner";
import HomeFooter from "../components/homepage/HomeFooter";
import HomeHeader from "../components/homepage/HomeHeader";
import UserAvatar from "../components/profile/UserAvatar";
import { useAuth } from "../context/AuthContext";
import { applyImageFallback, getCategoryTheme, resolveEventImageUrl } from "../utils/eventMedia";
import { formatEventDate, formatINR, isPastEvent } from "../utils/formatters";

const ACCOUNT_TABS = [
  { id: "profile", label: "Profile & Details" },
  { id: "orders", label: "Your Orders" },
  { id: "wishlist", label: "Saved Events & Wishlist" },
  { id: "past-bookings", label: "Past Bookings" },
  { id: "payments", label: "Saved Payments & Cards" },
  { id: "support", label: "Help & Support" },
  { id: "settings", label: "Settings & Security" },
];

const VALID_TABS = new Set(ACCOUNT_TABS.map((t) => t.id));

function TabIcon({ id, active }) {
  const cls = `h-4 w-4 shrink-0 ${active ? "text-violet-700" : "text-slate-500"}`;
  switch (id) {
    case "profile":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20a8 8 0 0 1 16 0" strokeLinecap="round" />
        </svg>
      );
    case "orders":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M3 9V7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a3 3 0 0 0 0 6v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a3 3 0 0 0 0-6Z" />
        </svg>
      );
    case "wishlist":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M12 21s-7-4.5-9.5-9A5.5 5.5 0 0 1 12 6.5 5.5 5.5 0 0 1 21.5 12C19 16.5 12 21 12 21Z" />
        </svg>
      );
    case "past-bookings":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8" strokeLinecap="round" />
          <path d="M3 3v5h5M12 7v5l3 2" strokeLinecap="round" />
        </svg>
      );
    case "payments":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <path d="M2 10h20" />
        </svg>
      );
    case "support":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="12" cy="12" r="9" />
          <path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 1.5-2.5 2-2.5 3.5M12 16.5h.01" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.02 1.42 1.09H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
        </svg>
      );
  }
}

export default function AccountPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get("tab");
  const activeTab = VALID_TABS.has(initialTab) ? initialTab : "orders";

  const [bookings, setBookings] = useState([]);
  const [trendingEvents, setTrendingEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCity, setSelectedCity] = useState("New Delhi");
  const [language, setLanguage] = useState("EN");

  const loadAccountData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [myBookings, upcoming] = await Promise.all([
        bookingsApi.listMine(),
        eventsApi.listUpcoming(),
      ]);
      setBookings(Array.isArray(myBookings) ? myBookings : []);
      setTrendingEvents(Array.isArray(upcoming) ? upcoming.slice(0, 3) : []);
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to load account records."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccountData();
  }, [loadAccountData]);

  const pastBookings = useMemo(
    () => bookings.filter((b) => isPastEvent(b.event?.event_datetime)),
    [bookings]
  );

  const handleSelectTab = (tabId) => {
    setSearchParams({ tab: tabId });
  };

  const handleCancelBooking = async (bookingId) => {
    setCancellingId(bookingId);
    setError("");
    setSuccess("");
    try {
      const updated = await bookingsApi.cancel(bookingId);
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? updated : b)));
      setSuccess(`Booking #${bookingId} cancelled and seats restored.`);
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to cancel booking."));
    } finally {
      setCancellingId(null);
    }
  };

  const renderBookingList = (items, emptyTitle, emptySubtitle) => {
    if (loading) {
      return <LoadingSpinner label="Loading bookings..." />;
    }

    if (items.length === 0) {
      return (
        <div className="py-10 text-center">
          <div className="mx-auto mb-4 flex h-24 w-24 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-100 via-purple-50 to-orange-100">
            <svg viewBox="0 0 64 64" className="h-14 w-14 text-violet-700" fill="none" stroke="currentColor" strokeWidth="2.2">
              <rect x="8" y="18" width="42" height="28" rx="4" fill="#ede9fe" />
              <circle cx="42" cy="36" r="9" fill="#ffffff" stroke="#6d28d9" />
              <path d="m49 43 7 7" stroke="#f25c3b" strokeWidth="3" strokeLinecap="round" />
            </svg>
          </div>
          <h3 className="text-lg font-extrabold text-slate-900">{emptyTitle}</h3>
          <p className="mx-auto mt-1.5 max-w-md text-xs text-slate-500 sm:text-sm">
            {emptySubtitle}
          </p>
          <Link
            to="/"
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#f25c3b] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#e04c2c]"
          >
            <span>Explore Events</span>
            <span aria-hidden="true">&rarr;</span>
          </Link>

          {trendingEvents.length > 0 && (
            <div className="mt-8 border-t border-slate-100 pt-5">
              <p className="mb-3 text-xs font-semibold text-slate-500">Explore Trending Events</p>
              <div className="flex flex-wrap justify-center gap-2.5">
                {trendingEvents.map((evt) => {
                  return (
                    <Link
                      key={evt.id}
                      to={`/events/${evt.id}`}
                      className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-xs transition hover:border-violet-300"
                    >
                      <img
                        src={resolveEventImageUrl(evt.banner_image, evt.category)}
                        alt={evt.name}
                        className="h-5 w-7 rounded object-cover"
                        onError={(e) => applyImageFallback(e, evt.category)}
                      />
                      <span>{evt.name}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="space-y-3">
        {items.map((booking) => {
          const isConfirmed = booking.status === "CONFIRMED";
          const canCancel = isConfirmed && !isPastEvent(booking.event?.event_datetime);
          const openTicketPage = () => {
            if (isConfirmed) {
              navigate(`/my-bookings?booking=${booking.id}`);
            }
          };

          return (
            <article
              key={booking.id}
              onClick={openTicketPage}
              className={`flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-4 transition sm:flex-row sm:items-center ${
                isConfirmed
                  ? "cursor-pointer hover:border-violet-300 hover:bg-violet-50/25"
                  : ""
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      isConfirmed ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {booking.status}
                  </span>
                  <span className="font-mono text-xs text-slate-400">
                    {booking.booking_reference
                      ? `${booking.booking_reference} • `
                      : ""}
                    Order #{booking.id} &bull; {booking.event?.event_code}
                  </span>
                </div>
                <Link
                  to={`/events/${booking.event?.id}`}
                  onClick={(e) => e.stopPropagation()}
                  className="mt-1 block text-sm font-bold text-slate-900 hover:text-violet-700"
                >
                  {booking.event?.name}
                </Link>
                <p className="text-xs text-slate-500">
                  {booking.event?.venue} &bull; {formatEventDate(booking.event?.event_datetime)}
                </p>
                {Array.isArray(booking.seats) && booking.seats.length > 0 && (
                  <p className="mt-1 text-[11px] font-semibold text-violet-700">
                    Seats:{" "}
                    {booking.seats
                      .map((s) => `${s.section_name} Row ${s.row_label}-${s.seat_number}`)
                      .join(", ")}
                  </p>
                )}
              </div>
              <div className="flex flex-col items-start gap-1.5 sm:items-end">
                <p className="text-xs text-slate-500">
                  {booking.ticket_count} ticket(s) &times; {formatINR(booking.price_per_ticket)}
                </p>
                <p className="text-base font-extrabold text-slate-900">
                  {formatINR(booking.total_amount)}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {isConfirmed && (
                    <Link
                      to={`/my-bookings?booking=${booking.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-100"
                    >
                      View Ticket &rarr;
                    </Link>
                  )}
                  {canCancel && (
                    <button
                      type="button"
                      disabled={cancellingId === booking.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCancelBooking(booking.id);
                      }}
                      className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                    >
                      {cancellingId === booking.id ? "Cancelling..." : "Cancel Booking"}
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    );
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#f6f6fb] text-slate-900">
      <HomeHeader
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSearchSubmit={(e) => {
          e.preventDefault();
          navigate("/", { state: { scrollTo: "explore-events" } });
        }}
        selectedCity={selectedCity}
        onCityChange={(city) => {
          setSelectedCity(city);
          navigate("/", { state: { scrollTo: "explore-events" } });
        }}
        language={language}
        onToggleLanguage={() => setLanguage((prev) => (prev === "EN" ? "HI" : "EN"))}
        onExploreEvents={() => navigate("/", { state: { scrollTo: "explore-events" } })}
        onOpenCalendar={() => navigate("/", { state: { scrollTo: "calendar-section" } })}
        onFilterOffers={() => navigate("/", { state: { scrollTo: "explore-events" } })}
        onScrollCorporate={() => navigate("/", { state: { scrollTo: "why-onshow" } })}
        onScrollMobileApp={() => navigate("/", { state: { scrollTo: "mobile-app" } })}
      />

      <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Navigation Panel */}
          <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-4 xl:col-span-3">
            <h1 className="text-xl font-extrabold text-slate-900">My Account</h1>

            <div className="mt-4 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <UserAvatar fullName={user?.full_name} size="md" />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-slate-900">{user?.full_name}</p>
                <p className="truncate text-xs text-slate-500">{user?.email}</p>
              </div>
            </div>

            <nav className="mt-4 space-y-1" aria-label="Account sections">
              {ACCOUNT_TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleSelectTab(tab.id)}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition sm:text-sm ${
                      isActive
                        ? "border-l-4 border-[#f25c3b] bg-violet-50 text-violet-800"
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <TabIcon id={tab.id} active={isActive} />
                      <span>{tab.label}</span>
                    </span>
                    {isActive && <span aria-hidden="true">&rsaquo;</span>}
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Right Content Panel */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 lg:col-span-8 xl:col-span-9">
            <div className="mb-4 space-y-2">
              <StatusBanner type="error" message={error} onDismiss={() => setError("")} />
              <StatusBanner type="success" message={success} onDismiss={() => setSuccess("")} />
            </div>

            {activeTab === "orders" && (
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">Your Orders</h2>
                <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                  Manage and view your live event tickets &amp; bookings
                </p>
                <div className="mt-5">
                  {renderBookingList(
                    bookings,
                    "You have no bookings.",
                    "How about you get started? Discover live concerts, festivals, and stand-up comedy near you."
                  )}
                </div>
              </div>
            )}

            {activeTab === "past-bookings" && (
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">Past Bookings</h2>
                <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                  Review your completed and historical event bookings
                </p>
                <div className="mt-5">
                  {renderBookingList(
                    pastBookings,
                    "No past bookings yet.",
                    "Bookings for events that have already taken place will appear here."
                  )}
                </div>
              </div>
            )}

            {activeTab === "profile" && (
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">Profile &amp; Details</h2>
                <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                  Your authenticated OnShow account information
                </p>

                <div className="mt-5 grid gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-5 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold uppercase text-slate-500">Full Name</p>
                    <p className="mt-1 text-sm font-bold text-slate-900">{user?.full_name}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase text-slate-500">Email Address</p>
                    <p className="mt-1 text-sm font-bold text-slate-900">{user?.email}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase text-slate-500">Account Role</p>
                    <p className="mt-1 text-sm font-bold text-slate-900">{user?.role}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase text-slate-500">Member Since</p>
                    <p className="mt-1 text-sm font-bold text-slate-900">
                      {user?.created_at ? formatEventDate(user.created_at) : "Active"}
                    </p>
                  </div>
                  {user?.last_login_at && (
                    <div>
                      <p className="text-xs font-semibold uppercase text-slate-500">Last Sign-In</p>
                      <p className="mt-1 text-sm font-bold text-slate-900">
                        {formatEventDate(user.last_login_at)}
                      </p>
                    </div>
                  )}
                </div>

                <p className="mt-4 text-xs text-slate-500">
                  Profile editing is currently read-only because a backend profile update endpoint has not been implemented yet.
                </p>
              </div>
            )}

            {activeTab === "wishlist" && (
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">
                  Saved Events &amp; Wishlist
                </h2>
                <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                  Keep track of events you plan to attend
                </p>
                <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
                  <p className="text-sm font-semibold text-slate-800">
                    Saved Events &amp; Wishlist persistence is not yet supported by the OnShow backend API.
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    You can still browse and book any upcoming event directly from the homepage.
                  </p>
                  <Link
                    to="/"
                    className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#f25c3b] px-4 py-2 text-xs font-bold text-white"
                  >
                    Explore Events &rarr;
                  </Link>
                </div>
              </div>
            )}

            {activeTab === "payments" && (
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">
                  Saved Payments &amp; Cards
                </h2>
                <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                  Payment method management
                </p>
                <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
                  <p className="text-sm font-semibold text-slate-800">
                    Payment cards and billing methods are not stored by the OnShow backend API.
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    For security, no card numbers or sensitive payment details are saved on this platform.
                  </p>
                </div>
              </div>
            )}

            {activeTab === "support" && (
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">Help &amp; Support</h2>
                <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                  Booking guidelines, cancellations, and contact assistance
                </p>
                <div className="mt-5 space-y-4">
                  <div className="rounded-xl border border-slate-200 p-4">
                    <h3 className="text-sm font-bold text-slate-900">Cancellation Policy</h3>
                    <p className="mt-1 text-xs text-slate-600">
                      You can cancel your own confirmed bookings anytime before the event starts. Seats are restored to the event automatically.
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-4">
                    <h3 className="text-sm font-bold text-slate-900">Contact Support</h3>
                    <p className="mt-1 text-xs text-slate-600">
                      Need help with an order? Email{" "}
                      <a
                        href="mailto:rayyanjuraidkhan@gmail.com"
                        className="font-semibold text-violet-700 hover:underline"
                      >
                        rayyanjuraidkhan@gmail.com
                      </a>
                      .
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "settings" && (
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">Settings &amp; Security</h2>
                <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                  Authentication protection and session controls
                </p>
                <div className="mt-5 space-y-4">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-700 space-y-1.5">
                    <p>
                      <strong>Password Security:</strong> Protected with Argon2 hashing.
                    </p>
                    <p>
                      <strong>Session Status:</strong> Signed in via JWT Bearer authentication ({user?.email}).
                    </p>
                    <p className="text-slate-500">
                      Notification preferences and password change endpoints are not yet implemented in the backend API.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      startTransition(() => {
                        navigate("/", { replace: true });
                        logout();
                      });
                    }}
                    className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-[#e11d48] hover:bg-rose-100"
                  >
                    Sign Out
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      <HomeFooter
        onSelectCategory={() => navigate("/", { state: { scrollTo: "explore-events" } })}
        onSelectCity={() => navigate("/", { state: { scrollTo: "explore-events" } })}
      />
    </div>
  );
}
