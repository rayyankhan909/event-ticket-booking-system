import { Link } from "react-router-dom";
import { LOGO_IMAGE } from "../../utils/eventMedia";

export default function PaymentProgressHeader({ activeStep = 2, eventId }) {
  const isConfirmation = activeStep === 3;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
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

        <nav aria-label="Checkout progress" className="flex items-center gap-2.5 text-xs sm:gap-4 sm:text-sm">
          {eventId ? (
            <Link
              to={`/events/${eventId}`}
              className="font-medium text-slate-500 transition hover:text-violet-700"
            >
              1. Select Tickets
            </Link>
          ) : (
            <span className="font-medium text-slate-500">1. Select Tickets</span>
          )}

          <span className="h-px w-6 bg-slate-300 sm:w-10" aria-hidden="true" />

          <span
            className={
              isConfirmation
                ? "font-semibold text-emerald-700"
                : "font-bold text-violet-700"
            }
          >
            {isConfirmation ? "2. Payment" : "2. Payment (Active)"}
          </span>

          <span className="h-px w-6 bg-slate-300 sm:w-10" aria-hidden="true" />

          <span
            className={
              isConfirmation
                ? "font-bold text-violet-700"
                : "font-medium text-slate-400"
            }
          >
            {isConfirmation ? "3. Confirmation (Active)" : "3. Confirmation"}
          </span>
        </nav>

        <div className="hidden text-xs font-semibold text-slate-500 sm:block">
          Demo Checkout
        </div>
      </div>
    </header>
  );
}
