import { formatEventDate, formatINR } from "../../utils/formatters";

export default function BookingSummaryCard({ payment, submitting, onSubmitPayment }) {
  const evt = payment?.event;
  if (!payment || !evt) return null;

  const locationText =
    evt.city && !evt.venue?.toLowerCase().includes(evt.city.toLowerCase())
      ? `${evt.venue}, ${evt.city}`
      : evt.venue;

  const totalText = formatINR(payment.total_amount);

  return (
    <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="border-b border-slate-100 pb-4">
        <h2 className="text-base font-bold text-slate-900 sm:text-lg">{evt.name}</h2>
        <p className="mt-1 text-xs text-slate-500">{locationText}</p>
        <p className="mt-0.5 text-xs text-slate-500">{formatEventDate(evt.event_datetime)}</p>
      </div>

      <div className="border-b border-slate-100 py-3.5">
        {Array.isArray(payment.seats) && payment.seats.length > 0 ? (
          <div className="space-y-1.5">
            <p className="text-xs font-bold text-slate-900 sm:text-sm">
              Selected Seats ({payment.seats.length})
            </p>
            <ul className="space-y-1 text-xs text-slate-600">
              {payment.seats.map((seat) => (
                <li key={seat.id} className="flex items-center justify-between gap-2">
                  <span>
                    {seat.section_name} &ndash; Row {seat.row_label}, Seat {seat.seat_number}
                  </span>
                  <span className="font-semibold text-slate-800">{formatINR(seat.price)}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <>
            <p className="text-xs font-bold text-slate-900 sm:text-sm">
              {payment.ticket_count}x General Access
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {formatINR(payment.price_per_ticket)} per ticket
            </p>
          </>
        )}
      </div>

      <div className="space-y-2 border-b border-slate-100 py-3.5 text-xs text-slate-600 sm:text-sm">
        <div className="flex items-center justify-between">
          <span>Ticket Amount</span>
          <span className="font-medium text-slate-900">{totalText}</span>
        </div>
      </div>

      <div className="flex items-center justify-between py-4">
        <span className="text-sm font-bold text-slate-900 sm:text-base">Total Payable</span>
        <span className="text-base font-extrabold text-slate-900 sm:text-lg">{totalText}</span>
      </div>

      <button
        type="button"
        disabled={submitting}
        onClick={onSubmitPayment}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
      >
        {submitting ? "Processing Demo Payment..." : `Pay ${totalText} (Demo)`}
      </button>

      <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3.5 text-center text-[10px] font-medium text-slate-500">
        <div>Simulated Checkout</div>
        <div>Demo Mode Only</div>
        <div>No Real Charge</div>
      </div>
    </aside>
  );
}
