import { useCallback, useEffect, useState } from "react";
import { adminApi } from "../api/adminApi";
import { extractErrorMessage } from "../api/axiosClient";
import { eventsApi } from "../api/eventsApi";
import AdminEventForm from "../components/AdminEventForm";
import LoadingSpinner from "../components/LoadingSpinner";
import StatusBanner from "../components/StatusBanner";
import { formatCurrency, formatEventDate } from "../utils/formatters";

export default function AdminDashboardPage() {
  const [activeTab, setActiveTab] = useState("events");
  const [events, setEvents] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingEvent, setSavingEvent] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [seatInputs, setSeatInputs] = useState({});
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [allEvents, allBookings] = await Promise.all([
        adminApi.listAllEvents(),
        adminApi.listAllBookings(),
      ]);
      setEvents(allEvents);
      setBookings(allBookings);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load admin data."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleSaveEvent = async (payload) => {
    setSavingEvent(true);
    setError("");
    setSuccess("");
    try {
      if (editingEvent) {
        const updated = await eventsApi.update(editingEvent.id, payload);
        setEvents((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
        setEditingEvent(null);
        setSuccess(`Updated event '${updated.name}'.`);
      } else {
        const created = await eventsApi.create(payload);
        setEvents((prev) => [created, ...prev]);
        setSuccess(`Created event '${created.name}'.`);
      }
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to save event."));
    } finally {
      setSavingEvent(false);
    }
  };

  const handleDeleteEvent = async (event) => {
    setError("");
    setSuccess("");
    try {
      await eventsApi.remove(event.id);
      setEvents((prev) => prev.filter((e) => e.id !== event.id));
      setSuccess(`Deleted event '${event.name}'.`);
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to delete event."));
    }
  };

  const handleAddSeats = async (event) => {
    const raw = seatInputs[event.id] ?? "";
    const seats = Number(raw);
    setError("");
    setSuccess("");

    if (!Number.isInteger(seats) || seats < 1) {
      setError("Seats to add must be a whole number of at least 1.");
      return;
    }

    try {
      const updated = await eventsApi.addSeats(event.id, seats);
      setEvents((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
      setSeatInputs((prev) => ({ ...prev, [event.id]: "" }));
      setSuccess(`Added ${seats} seat(s) to '${updated.name}'.`);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to add seats."));
    }
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Admin Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">
            Create, update, delete events, add seat capacity, and review customer bookings.
          </p>
        </div>

        <div className="flex gap-2 rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setActiveTab("events")}
            className={`rounded-lg px-4 py-2 text-sm font-semibold ${
              activeTab === "events" ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Events ({events.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("bookings")}
            className={`rounded-lg px-4 py-2 text-sm font-semibold ${
              activeTab === "bookings" ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Bookings ({bookings.length})
          </button>
        </div>
      </div>

      <div className="mb-4 space-y-2">
        <StatusBanner type="error" message={error} onDismiss={() => setError("")} />
        <StatusBanner type="success" message={success} onDismiss={() => setSuccess("")} />
      </div>

      {loading ? (
        <LoadingSpinner label="Loading admin workspace..." />
      ) : activeTab === "events" ? (
        <div className="space-y-8">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-4 text-lg font-bold text-slate-900">
              {editingEvent ? `Edit Event (${editingEvent.event_code})` : "Create New Event"}
            </h2>
            <AdminEventForm
              initialEvent={editingEvent}
              onSubmit={handleSaveEvent}
              onCancel={editingEvent ? () => setEditingEvent(null) : null}
              submitting={savingEvent}
            />
          </div>

          <div className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900">All Events</h2>
            {events.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                No events created yet.
              </p>
            ) : (
              events.map((event) => (
                <article
                  key={event.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-slate-700">
                        {event.category}
                      </span>
                      <span className="font-mono text-xs text-slate-400">{event.event_code}</span>
                    </div>
                    <h3 className="mt-1 text-lg font-bold text-slate-900">{event.name}</h3>
                    <p className="text-sm text-slate-600">
                      {event.venue} • {formatEventDate(event.event_datetime)}
                    </p>
                    <p className="mt-1 text-sm font-medium text-slate-700">
                      {formatCurrency(event.ticket_price)} •{" "}
                      <span className="text-emerald-700">{event.available_seats} seats</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1.5">
                      <input
                        type="number"
                        min="1"
                        step="1"
                        aria-label={`Seats to add for ${event.event_code}`}
                        placeholder="+ seats"
                        value={seatInputs[event.id] ?? ""}
                        onChange={(e) =>
                          setSeatInputs((prev) => ({ ...prev, [event.id]: e.target.value }))
                        }
                        className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddSeats(event)}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        Add Seats
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setEditingEvent(event)}
                      className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteEvent(event)}
                      className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          {bookings.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">No bookings recorded yet.</p>
          ) : (
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Booking</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Event</th>
                  <th className="px-4 py-3">Tickets</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map((b) => (
                  <tr key={b.id}>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">#{b.id}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{b.user?.full_name}</div>
                      <div className="text-xs text-slate-500">{b.user?.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{b.event?.name}</div>
                      <div className="text-xs text-slate-500">{b.event?.event_code}</div>
                    </td>
                    <td className="px-4 py-3">{b.ticket_count}</td>
                    <td className="px-4 py-3 font-semibold">{formatCurrency(b.total_amount)}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          b.status === "CONFIRMED"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {b.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </section>
  );
}
