import { Link, useLocation, useNavigate } from "react-router-dom";
import { LOGO_IMAGE } from "../../utils/eventMedia";
import { scrollToSection } from "../../utils/scroll";

export default function HomeFooter({ onSelectCategory, onSelectCity }) {
  const location = useLocation();
  const navigate = useNavigate();

  const handleWhyOnShowClick = () => {
    if (location.pathname === "/") {
      scrollToSection("why-onshow");
    } else {
      navigate("/", { state: { scrollTo: "why-onshow" } });
    }
  };
  return (
    <footer className="mt-14 border-t border-slate-200 bg-slate-50 pt-10 pb-6 text-slate-600">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-1">
            <Link to="/" className="flex items-center gap-2">
              <span className="relative flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white">
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                  <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6Z" />
                </svg>
                <img
                  src={LOGO_IMAGE}
                  alt="OnShow footer logo"
                  className="absolute inset-0 h-full w-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
              </span>
              <span className="text-base font-extrabold text-slate-900">
                ON<span className="text-violet-700">SHOW</span>
              </span>
            </Link>
            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              Search events, artists, venues, cities...
              <br />
              Discover. Book. Experience.
            </p>
            <div className="mt-4 flex items-center gap-2.5 text-slate-400">
              <span className="rounded-full border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold">
                FB
              </span>
              <span className="rounded-full border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold">
                IG
              </span>
              <span className="rounded-full border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold">
                YT
              </span>
              <span className="rounded-full border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold">
                X
              </span>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-900">
              Events by Category
            </h3>
            <ul className="mt-3 space-y-1.5 text-xs">
              <li>
                <button
                  type="button"
                  onClick={() => onSelectCategory({ key: "concert", category: "concert", q: "" })}
                  className="hover:text-violet-700"
                >
                  Concerts
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onSelectCategory({ key: "standup", category: "theatre", q: "" })}
                  className="hover:text-violet-700"
                >
                  Comedy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onSelectCategory({ key: "sports", category: "sports", q: "" })}
                  className="hover:text-violet-700"
                >
                  Sports
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onSelectCategory({ key: "festivals", category: "", q: "Festival" })}
                  className="hover:text-violet-700"
                >
                  Festivals
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onSelectCategory({ key: "cultural", category: "theatre", q: "" })}
                  className="hover:text-violet-700"
                >
                  Theatre
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onSelectCategory({ key: "workshops", category: "conference", q: "" })}
                  className="hover:text-violet-700"
                >
                  Workshops
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-900">Top Cities</h3>
            <ul className="mt-3 space-y-1.5 text-xs">
              {["Delhi NCR", "Mumbai", "Bengaluru", "Hyderabad", "Pune", "Goa"].map((city) => (
                <li key={city}>
                  <button
                    type="button"
                    onClick={() => onSelectCity(city)}
                    className="hover:text-violet-700"
                  >
                    {city}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-900">Company</h3>
            <ul className="mt-3 space-y-1.5 text-xs">
              <li>
                <button
                  type="button"
                  onClick={handleWhyOnShowClick}
                  className="hover:text-violet-700"
                >
                  About Us
                </button>
              </li>
              <li>
                <Link to="/events" className="hover:text-violet-700">
                  Explore Events
                </Link>
              </li>
              <li>
                <Link to="/my-bookings" className="hover:text-violet-700">
                  My Bookings
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:text-violet-700">
                  Organizer Portal
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-900">
              Help & Policies
            </h3>
            <ul className="mt-3 space-y-1.5 text-xs">
              <li>
                <a href="mailto:rayyanjuraidkhan@gmail.com" className="hover:text-violet-700">
                  Customer Support
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={handleWhyOnShowClick}
                  className="hover:text-violet-700"
                >
                  Verified Tickets Policy
                </button>
              </li>
              <li>
                <Link to="/my-bookings" className="hover:text-violet-700">
                  Ticket Cancellation
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-4 border-t border-slate-200 pt-5 text-xs text-slate-500 sm:flex-row">
          <div>
            <p>&copy; {new Date().getFullYear()} ONSHOW Event Ticketing. All rights reserved. | Made with ❤️ in India</p>
            <p className="mt-1 font-medium text-slate-700">
              Made by Rayyan &bull;{" "}
              <a
                href="mailto:rayyanjuraidkhan@gmail.com"
                className="text-violet-700 hover:underline"
              >
                rayyanjuraidkhan@gmail.com
              </a>
            </p>
          </div>

          <div className="flex items-center gap-2 text-[10px] font-bold text-slate-600">
            <span className="rounded border border-slate-200 bg-white px-2 py-0.5">UPI</span>
            <span className="rounded border border-slate-200 bg-white px-2 py-0.5 text-blue-700">
              VISA
            </span>
            <span className="rounded border border-slate-200 bg-white px-2 py-0.5 text-rose-600">
              Mastercard
            </span>
            <span className="rounded border border-slate-200 bg-white px-2 py-0.5 text-sky-700">
              AMEX
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
