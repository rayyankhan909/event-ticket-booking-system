import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function HomePage() {
  const { isAuthenticated, isAdmin, user } = useAuth();

  return (
    <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="rounded-3xl bg-gradient-to-br from-indigo-700 via-indigo-600 to-violet-700 px-6 py-14 text-white shadow-lg sm:px-12">
        <span className="inline-flex rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider">
          OnShow Ticketing Platform
        </span>
        <h1 className="mt-4 max-w-2xl text-3xl font-extrabold tracking-tight sm:text-5xl">
          Discover unforgettable live concerts, conferences, sports, and theatre.
        </h1>
        <p className="mt-4 max-w-xl text-base text-indigo-100 sm:text-lg">
          Reserve seats in real time with guaranteed capacity protection, transparent pricing, and
          instant booking management.
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          {isAuthenticated ? (
            <>
              <Link
                to="/events"
                className="rounded-xl bg-white px-5 py-3 text-sm font-bold text-indigo-700 shadow hover:bg-indigo-50"
              >
                Explore Upcoming Events
              </Link>
              <Link
                to="/my-bookings"
                className="rounded-xl border border-white/40 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10"
              >
                My Bookings
              </Link>
              {isAdmin && (
                <Link
                  to="/admin"
                  className="rounded-xl bg-amber-400 px-5 py-3 text-sm font-bold text-slate-900 hover:bg-amber-300"
                >
                  Open Admin Dashboard
                </Link>
              )}
            </>
          ) : (
            <>
              <Link
                to="/register"
                className="rounded-xl bg-white px-5 py-3 text-sm font-bold text-indigo-700 shadow hover:bg-indigo-50"
              >
                Create Free Account
              </Link>
              <Link
                to="/login"
                className="rounded-xl border border-white/40 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10"
              >
                Sign In
              </Link>
            </>
          )}
        </div>
        {isAuthenticated && (
          <p className="mt-6 text-sm text-indigo-100">
            Signed in as <strong>{user?.full_name}</strong> ({user?.email})
          </p>
        )}
      </div>

      <div className="mt-10 grid gap-6 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">Smart Search & Filters</h2>
          <p className="mt-2 text-sm text-slate-600">
            Filter upcoming events by name, venue, category, date window, or ticket price range.
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">Zero Overbooking</h2>
          <p className="mt-2 text-sm text-slate-600">
            PostgreSQL transactions with row-level locking protect seat counts even under concurrent requests.
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">Flexible Cancellations</h2>
          <p className="mt-2 text-sm text-slate-600">
            View booking receipts anytime and cancel eligible bookings before an event begins.
          </p>
        </div>
      </div>
    </section>
  );
}
