export default function SeatLegendBar() {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2 text-[11px] font-semibold text-slate-700 shadow-2xs sm:gap-4">
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full bg-slate-300" aria-hidden="true" />
        Occupied
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full bg-rose-500" aria-hidden="true" />
        VIP Seat
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full bg-amber-500" aria-hidden="true" />
        Standard
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full bg-violet-600" aria-hidden="true" />
        Economical
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span
          className="h-2.5 w-2.5 rounded-full border-2 border-dashed border-amber-500 bg-amber-100"
          aria-hidden="true"
        />
        Reserved
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span
          className="h-3 w-3 rounded-full border-2 border-violet-700 bg-violet-100"
          aria-hidden="true"
        />
        Selected
      </span>
    </div>
  );
}
