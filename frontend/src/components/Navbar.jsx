import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { isAuthenticated, isAdmin, user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    setMenuOpen(false);
    navigate("/login");
  };

  const navigateToSection = (sectionId) => {
    setMenuOpen(false);
    navigate("/", { state: { scrollTo: sectionId } });
  };

  const navLinkClass = ({ isActive }) =>
    `rounded-lg px-3 py-2 text-sm font-medium transition ${
      isActive ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
    }`;

  const navBtnClass =
    "rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900";

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
            OS
          </span>
          <span>OnShow</span>
        </Link>

        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 md:hidden"
          aria-label="Toggle navigation menu"
        >
          Menu
        </button>

        <nav className="hidden items-center gap-2 md:flex">
          <NavLink to="/" className={navLinkClass}>
            Home
          </NavLink>
          <button
            type="button"
            onClick={() => navigateToSection("explore-events")}
            className={navBtnClass}
          >
            Explore Events
          </button>
          <button
            type="button"
            onClick={() => navigateToSection("calendar-section")}
            className={navBtnClass}
          >
            Calendar
          </button>
          {isAuthenticated ? (
            <>
              <NavLink to="/my-bookings" className={navLinkClass}>
                My Bookings
              </NavLink>
              {isAdmin && (
                <NavLink to="/admin" className={navLinkClass}>
                  Admin Dashboard
                </NavLink>
              )}
              <div className="ml-3 flex items-center gap-3 border-l border-slate-200 pl-3">
                <span className="text-xs font-medium text-slate-500">
                  {user?.full_name} ({user?.role})
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  Logout
                </button>
              </div>
            </>
          ) : (
            <>
              <NavLink to="/login" className={navLinkClass}>
                Login
              </NavLink>
              <Link
                to="/register"
                className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Register
              </Link>
            </>
          )}
        </nav>
      </div>

      {menuOpen && (
        <nav className="flex flex-col gap-1 border-t border-slate-200 bg-white px-4 py-3 md:hidden">
          <NavLink to="/" className={navLinkClass} onClick={() => setMenuOpen(false)}>
            Home
          </NavLink>
          <button
            type="button"
            onClick={() => navigateToSection("explore-events")}
            className={`${navBtnClass} text-left`}
          >
            Explore Events
          </button>
          <button
            type="button"
            onClick={() => navigateToSection("calendar-section")}
            className={`${navBtnClass} text-left`}
          >
            Calendar
          </button>
          {isAuthenticated ? (
            <>
              <NavLink to="/my-bookings" className={navLinkClass} onClick={() => setMenuOpen(false)}>
                My Bookings
              </NavLink>
              {isAdmin && (
                <NavLink to="/admin" className={navLinkClass} onClick={() => setMenuOpen(false)}>
                  Admin Dashboard
                </NavLink>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="mt-2 rounded-lg border border-slate-300 px-3 py-2 text-left text-sm font-medium text-slate-700"
              >
                Logout ({user?.full_name})
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login" className={navLinkClass} onClick={() => setMenuOpen(false)}>
                Login
              </NavLink>
              <NavLink to="/register" className={navLinkClass} onClick={() => setMenuOpen(false)}>
                Register
              </NavLink>
            </>
          )}
        </nav>
      )}
    </header>
  );
}
