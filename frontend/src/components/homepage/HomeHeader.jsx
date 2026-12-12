import { startTransition, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { LOGO_IMAGE } from "../../utils/eventMedia";
import ProfileDrawer from "../profile/ProfileDrawer";
import UserAvatar from "../profile/UserAvatar";

const CITIES = [
  "New Delhi",
  "Mumbai",
  "Bengaluru",
  "Hyderabad",
  "Pune",
  "Goa",
  "Chennai",
  "Kolkata",
  "All Cities",
];

export default function HomeHeader({
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  selectedCity,
  onCityChange,
  language,
  onToggleLanguage,
  onExploreEvents,
  onOpenCalendar,
  onFilterOffers,
  onScrollCorporate,
  onScrollMobileApp,
}) {
  const { isAuthenticated, isAdmin, user, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    setMobileMenuOpen(false);
    setDrawerOpen(false);
    startTransition(() => {
      navigate("/", { replace: true });
      logout();
    });
  };

  return (
    <header className="sticky top-0 z-30 bg-white shadow-xs">
      <div className="border-b border-slate-200">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex flex-1 items-center gap-4 min-w-[240px]">
            <Link to="/" className="flex items-center gap-2 shrink-0">
              <span className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-violet-600 via-purple-600 to-fuchsia-600 text-white shadow-sm">
                <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
                  <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6Z" />
                </svg>
                <img
                  src={LOGO_IMAGE}
                  alt="OnShow logo"
                  className="absolute inset-0 h-full w-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
              </span>
              <span className="leading-tight">
                <span className="block text-base font-extrabold tracking-tight text-slate-900">
                  ON<span className="text-violet-700">SHOW</span>
                </span>
                <span className="block text-[9px] font-medium tracking-wide text-slate-500">
                  Discover. Book. Experience.
                </span>
              </span>
            </Link>

            <form
              onSubmit={onSearchSubmit}
              className="order-last flex w-full items-center rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 focus-within:border-violet-500 focus-within:bg-white sm:order-none sm:w-auto sm:flex-1 sm:max-w-sm"
            >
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
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search events, artists, venues, cities..."
                aria-label="Search events, artists, venues, cities"
                className="w-full bg-transparent text-xs text-slate-800 placeholder-slate-400 focus:outline-none"
              />
            </form>
          </div>

          <div className="hidden items-center gap-4 text-xs font-medium text-slate-700 lg:flex">
            <label className="flex items-center gap-1 cursor-pointer">
              <svg
                viewBox="0 0 20 20"
                className="h-3.5 w-3.5 text-violet-700"
                fill="currentColor"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M10 2a6 6 0 0 0-6 6c0 4.5 6 10 6 10s6-5.5 6-10a6 6 0 0 0-6-6Zm0 8a2 2 0 1 1 0-4 2 2 0 0 1 0 4Z"
                  clipRule="evenodd"
                />
              </svg>
              <select
                aria-label="Select city"
                value={selectedCity}
                onChange={(e) => onCityChange(e.target.value)}
                className="bg-transparent font-semibold text-slate-800 focus:outline-none cursor-pointer"
              >
                {CITIES.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={onToggleLanguage}
              className="rounded-md px-1.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              aria-label="Toggle language"
            >
              {language === "EN" ? "EN / हिं" : "हिं / EN"}
            </button>

            <button type="button" onClick={onExploreEvents} className="hover:text-violet-700">
              Explore Events
            </button>
            <button type="button" onClick={onOpenCalendar} className="hover:text-violet-700">
              Calendar
            </button>
            <button type="button" onClick={onFilterOffers} className="hover:text-violet-700">
              Offers
            </button>
            <button type="button" onClick={onScrollCorporate} className="hover:text-violet-700">
              Corporate
            </button>
            <Link
              to={isAuthenticated ? "/list-event" : "/login"}
              className="hover:text-violet-700"
            >
              List Your Event
            </Link>

            {isAuthenticated ? (
              <div className="flex items-center gap-2.5">
                {isAdmin && (
                  <Link
                    to="/admin"
                    className="rounded-lg bg-amber-400 px-2.5 py-1.5 font-semibold text-slate-900 hover:bg-amber-300"
                  >
                    Admin
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  aria-label="Notifications"
                  className="rounded-full p-1.5 text-slate-600 hover:bg-slate-100 hover:text-violet-700"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                    <path d="M13.73 21a2 2 0 0 1-3.46 0" strokeLinecap="round" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-2.5 text-xs font-semibold text-slate-800 transition hover:border-violet-300 hover:bg-slate-50"
                >
                  <UserAvatar fullName={user?.full_name} size="sm" />
                  <span className="max-w-[130px] truncate">Hi, {user?.full_name}</span>
                  <span className="text-[10px] text-slate-400" aria-hidden="true">
                    &#9662;
                  </span>
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 font-semibold text-slate-800 hover:border-violet-500 hover:text-violet-700"
              >
                Sign In / Register
              </Link>
            )}

            <button
              type="button"
              onClick={onScrollMobileApp}
              className="leading-tight text-left text-[11px] font-semibold text-slate-600 hover:text-violet-700"
            >
              <span className="block text-[9px] font-normal text-slate-400">Download</span>
              Mobile App
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 lg:hidden"
            aria-label="Toggle homepage menu"
          >
            Menu
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="flex flex-col gap-2 border-t border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-slate-700 lg:hidden">
            <div className="flex items-center justify-between gap-2">
              <select
                value={selectedCity}
                onChange={(e) => onCityChange(e.target.value)}
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
              >
                {CITIES.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={onToggleLanguage}
                className="rounded-lg border border-slate-200 px-2.5 py-1.5"
              >
                {language === "EN" ? "EN / हिं" : "हिं / EN"}
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onExploreEvents();
              }}
              className="py-1 text-left"
            >
              Explore Events
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenCalendar();
              }}
              className="py-1 text-left"
            >
              Calendar
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onFilterOffers();
              }}
              className="py-1 text-left"
            >
              Offers
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onScrollCorporate();
              }}
              className="py-1 text-left"
            >
              Corporate
            </button>
            <Link
              to={isAuthenticated ? "/list-event" : "/login"}
              onClick={() => setMobileMenuOpen(false)}
              className="py-1"
            >
              List Your Event
            </Link>
            {isAuthenticated ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setDrawerOpen(true);
                  }}
                  className="flex items-center gap-2 py-1 text-left font-bold text-violet-700"
                >
                  <UserAvatar fullName={user?.full_name} size="sm" />
                  <span>Hi, {user?.full_name}</span>
                </button>
                {isAdmin && (
                  <Link to="/admin" onClick={() => setMobileMenuOpen(false)} className="py-1">
                    Admin Dashboard
                  </Link>
                )}
                <button type="button" onClick={handleLogout} className="py-1 text-left text-rose-600">
                  Sign Out
                </button>
              </>
            ) : (
              <Link to="/login" onClick={() => setMobileMenuOpen(false)} className="py-1 text-violet-700">
                Sign In / Register
              </Link>
            )}
          </div>
        )}
      </div>

      <div className="border-b border-slate-100 bg-gradient-to-r from-indigo-50/70 via-purple-50/80 to-orange-50/70 px-4 py-1.5 text-center text-[11px] font-medium text-slate-700">
        {language === "EN" ? (
          <>
            <span>Events that bring India together ❤️</span>
            <span className="mx-3 text-slate-300">|</span>
            <span>All Events. All Cities. One Platform.</span>
          </>
        ) : (
          <>
            <span>भारत को जोड़ने वाले लाइव इवेंट्स ❤️</span>
            <span className="mx-3 text-slate-300">|</span>
            <span>सभी इवेंट्स. सभी शहर. एक प्लेटफॉर्म.</span>
          </>
        )}
      </div>

      <ProfileDrawer
        isOpen={drawerOpen}
        user={user}
        onClose={() => setDrawerOpen(false)}
        onSignOut={handleLogout}
      />
    </header>
  );
}
