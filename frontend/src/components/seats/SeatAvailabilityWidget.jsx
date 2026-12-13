const CATEGORY_META = {
  vip: { label: "VIP Seats", dot: "bg-rose-500" },
  standard: { label: "Standard", dot: "bg-amber-500" },
  economical: { label: "Economical", dot: "bg-violet-600" },
};

export default function SeatAvailabilityWidget({ availability }) {
  if (!availability) return null;

  const pct = Number(availability.availability_percentage ?? 0);
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference - (Math.min(100, Math.max(0, pct)) / 100) * circumference;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
        Seat Availability
      </h2>

      <div className="mt-4 flex flex-col items-center">
        <div className="relative flex h-24 w-24 items-center justify-center">
          <svg viewBox="0 0 96 96" className="h-24 w-24 -rotate-90">
            <circle
              cx="48"
              cy="48"
              r={radius}
              fill="none"
              stroke="#e2e8f0"
              strokeWidth="8"
            />
            <circle
              cx="48"
              cy="48"
              r={radius}
              fill="none"
              stroke="url(#onshowSeatGrad)"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeOffset}
            />
            <defs>
              <linearGradient id="onshowSeatGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#7c3aed" />
                <stop offset="50%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#f43f5e" />
              </linearGradient>
            </defs>
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-xl font-extrabold leading-none text-slate-900">{pct}%</span>
            <span className="mt-0.5 text-[10px] font-medium text-slate-500">left</span>
          </div>
        </div>

        <div className="mt-3 grid w-full grid-cols-3 gap-1.5 rounded-xl bg-slate-50 p-2 text-center text-[11px]">
          <div>
            <span className="block font-bold text-slate-900">{availability.available_seats}</span>
            <span className="text-[10px] text-slate-500">Available</span>
          </div>
          <div>
            <span className="block font-bold text-amber-700">{availability.reserved_seats}</span>
            <span className="text-[10px] text-slate-500">Reserved</span>
          </div>
          <div>
            <span className="block font-bold text-slate-600">{availability.booked_seats}</span>
            <span className="text-[10px] text-slate-500">Booked</span>
          </div>
        </div>
      </div>

      {Array.isArray(availability.categories) && availability.categories.length > 0 && (
        <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-xs">
          {availability.categories.map((cat) => {
            const meta = CATEGORY_META[cat.category] || { label: cat.category, dot: "bg-slate-400" };
            return (
              <div key={cat.category} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-medium text-slate-700">
                  <span className={`h-2 w-2 rounded-full ${meta.dot}`} aria-hidden="true" />
                  {meta.label}
                </span>
                <span className="font-semibold text-slate-600">
                  {cat.availability_percentage}% available ({cat.available_seats}/{cat.total_seats})
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
