import { formatINR } from "../../utils/formatters";

const CATEGORY_LABELS = {
  vip: "VIP Seat",
  standard: "Standard Seat",
  economical: "Economical Seat",
};

function formatCountdown(seconds) {
  if (seconds == null || seconds <= 0) return "00:00";
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function SeatCartSummary({
  eventName,
  selectedSeats,
  onRemoveSeat,
  onClearSelection,
  onProceedToPayment,
  onReleaseHold,
  hasActiveHold,
  remainingSeconds,
  submitting,
}) {
  const totalAmount = selectedSeats.reduce((sum, s) => sum + Number(s.price ?? 0), 0);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
          Your Cart
        </h2>
        {selectedSeats.length > 0 && (
          <button
            type="button"
            onClick={onClearSelection}
            className="text-[11px] font-semibold text-violet-700 hover:underline"
          >
            Clear ({selectedSeats.length})
          </button>
        )}
      </div>

      <p className="mt-3 text-sm font-extrabold text-slate-900">{eventName}</p>

      {selectedSeats.length === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-center text-xs text-slate-500">
          Select one or more available seats on the seating map to add them to your cart.
        </p>
      ) : (
        <ul className="mt-3 max-h-56 space-y-2 overflow-y-auto pr-1 text-xs">
          {selectedSeats.map((seat) => (
            <li
              key={seat.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-2"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold text-slate-800">
                  {CATEGORY_LABELS[seat.seat_category] || "Seat"} &ndash; {seat.section_name}
                </p>
                <p className="text-[11px] text-slate-500">
                  Row {seat.row_label}, Seat {seat.seat_number}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="font-bold text-slate-900">{formatINR(seat.price)}</span>
                <button
                  type="button"
                  aria-label={`Remove Row ${seat.row_label} Seat ${seat.seat_number}`}
                  onClick={() => onRemoveSeat(seat.id)}
                  className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                >
                  &times;
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600">
        <div className="flex items-center justify-between">
          <span>Tickets</span>
          <span className="font-semibold text-slate-900">{selectedSeats.length}</span>
        </div>
        <div className="flex items-center justify-between">
          <span>Subtotal</span>
          <span className="font-semibold text-slate-900">{formatINR(totalAmount)}</span>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
        <span className="text-sm font-bold text-slate-900">Total:</span>
        <span className="text-lg font-extrabold text-slate-900">{formatINR(totalAmount)}</span>
      </div>

      <button
        type="button"
        disabled={selectedSeats.length === 0 || submitting}
        onClick={onProceedToPayment}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#f25c3b] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#e04c2c] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
      >
        {submitting ? "Reserving Seats..." : "Proceed to Payment \u2192"}
      </button>

      {hasActiveHold && remainingSeconds != null && (
        <div className="mt-3 flex items-center justify-between gap-2 rounded-lg bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800">
          <span>Seats held for {formatCountdown(remainingSeconds)}</span>
          <button
            type="button"
            onClick={onReleaseHold}
            className="font-bold text-amber-950 underline hover:no-underline"
          >
            Release
          </button>
        </div>
      )}
    </div>
  );
}
