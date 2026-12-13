import { formatINR } from "../../utils/formatters";

const CATEGORY_LABELS = {
  vip: "VIP Seat",
  standard: "Standard Seat",
  economical: "Economical Seat",
};

const CATEGORY_DOTS = {
  vip: "bg-rose-500",
  standard: "bg-amber-500",
  economical: "bg-violet-500",
};

export default function SeatTooltip({ seat, isSelected }) {
  if (!seat) return null;

  const categoryLabel = CATEGORY_LABELS[seat.seat_category] || "Seat";
  const dotClass = CATEGORY_DOTS[seat.seat_category] || "bg-violet-500";
  const isBooked = seat.status === "BOOKED";
  const isReservedOther = seat.status === "RESERVED" && !seat.reserved_by_me;

  let statusText = "Available";
  if (isSelected) statusText = "Selected";
  else if (isBooked) statusText = "Not Available";
  else if (isReservedOther) statusText = "Temporarily Reserved";
  else if (seat.status === "RESERVED" && seat.reserved_by_me) statusText = "Held by You";

  return (
    <div
      role="tooltip"
      className="pointer-events-none w-52 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-left text-white shadow-xl"
    >
      <div className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-slate-200">
        <span className={`h-2 w-2 rounded-full ${isBooked ? "bg-slate-400" : dotClass}`} aria-hidden="true" />
        <span>{categoryLabel}</span>
      </div>

      <p className="mt-0.5 text-center text-[10px] text-slate-400">{seat.section_name}</p>

      {!isBooked && !isReservedOther ? (
        <p className="mt-1.5 text-center text-base font-extrabold text-white">
          {formatINR(seat.price)}
        </p>
      ) : (
        <p className="mt-1.5 text-center text-xs font-bold text-amber-300">{statusText}</p>
      )}

      <div className="mt-2 flex items-center justify-between border-t border-slate-700 pt-1.5 text-[11px] text-slate-300">
        <span>Row {seat.row_label}</span>
        <span>Seat {seat.seat_number}</span>
      </div>
      <p className="mt-1 text-center text-[10px] font-medium text-slate-400">
        Status: {statusText}
      </p>
    </div>
  );
}
