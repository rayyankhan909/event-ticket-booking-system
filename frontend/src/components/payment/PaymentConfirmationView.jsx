import { useState } from "react";
import { Link } from "react-router-dom";
import { bookingsApi } from "../../api/bookingsApi";
import { formatEventDate, formatINR } from "../../utils/formatters";
import BookingQrCode from "../BookingQrCode";
import StatusBanner from "../StatusBanner";

export default function PaymentConfirmationView({ payment }) {
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const booking = payment?.booking;
  const evt = booking?.event || payment?.event;

  if (!booking || !evt) return null;

  const handleDownloadPdf = async () => {
    setDownloading(true);
    setDownloadError("");
    try {
      await bookingsApi.downloadPdf(booking.id, booking.booking_reference);
    } catch {
      setDownloadError("Unable to download ticket PDF right now.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950">
        <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
          Demo Payment – No Real Money Charged
        </p>
        <h1 className="mt-1 text-xl font-extrabold text-slate-900 sm:text-2xl">
          Booking Confirmed! Your tickets are ready.
        </h1>
        <p className="mt-1 text-xs text-slate-600 sm:text-sm">
          Transaction Reference: <span className="font-mono font-semibold">{payment.transaction_id}</span>
          {payment.payment_method && (
            <>
              {" "}
              &bull; Method: <span className="uppercase">{payment.payment_method}</span>
            </>
          )}
        </p>
      </div>

      {downloadError && (
        <StatusBanner type="error" message={downloadError} onDismiss={() => setDownloadError("")} />
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2.5">
            <span className="inline-flex rounded-full bg-violet-100 px-3 py-0.5 text-xs font-bold text-violet-800">
              Booking ID: {booking.booking_reference}
            </span>
            <h2 className="text-lg font-extrabold text-slate-900 sm:text-xl">{evt.name}</h2>
            <p className="text-xs text-slate-600 sm:text-sm">{evt.venue}</p>
            <p className="text-xs font-medium text-slate-500">
              {formatEventDate(evt.event_datetime)}
            </p>

            <div className="grid grid-cols-2 gap-4 pt-2 text-xs sm:text-sm">
              <div>
                <span className="block text-slate-400">Tickets</span>
                <strong className="text-slate-900">
                  {Array.isArray(booking.seats) && booking.seats.length > 0
                    ? `${booking.ticket_count} Assigned Seat(s)`
                    : `${booking.ticket_count}x General Access`}
                </strong>
              </div>
              <div>
                <span className="block text-slate-400">Total Amount</span>
                <strong className="text-violet-700">{formatINR(booking.total_amount)}</strong>
              </div>
            </div>

            {Array.isArray(booking.seats) && booking.seats.length > 0 && (
              <div className="rounded-xl border border-violet-100 bg-violet-50/70 p-3 text-xs">
                <p className="font-bold text-violet-900">Confirmed Seat Assignments</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {booking.seats.map((seat) => (
                    <span
                      key={seat.id}
                      className="rounded-md border border-violet-200 bg-white px-2 py-1 font-semibold text-slate-800"
                    >
                      {seat.section_name} &bull; Row {seat.row_label}, Seat {seat.seat_number}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-slate-50 p-4">
            <BookingQrCode
              value={booking.booking_reference}
              label={`QR code for booking ${booking.booking_reference}`}
            />
            <span className="mt-2 font-mono text-xs font-bold text-slate-800">
              {booking.booking_reference}
            </span>
            <span className="text-[11px] text-slate-500">Entry QR Pass</span>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-100 pt-5">
          <Link
            to={`/my-bookings?booking=${booking.id}`}
            className="rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-violet-700 sm:text-sm"
          >
            View My Tickets
          </Link>
          <button
            type="button"
            disabled={downloading}
            onClick={handleDownloadPdf}
            className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 sm:text-sm"
          >
            {downloading ? "Downloading PDF..." : "Download PDF Ticket"}
          </button>
          <Link
            to="/events"
            className="rounded-xl border border-transparent px-4 py-2.5 text-xs font-semibold text-slate-600 hover:text-violet-700 sm:text-sm"
          >
            Explore More Events
          </Link>
        </div>
      </div>
    </div>
  );
}
