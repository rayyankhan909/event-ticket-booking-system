import { useState } from "react";
import { Link } from "react-router-dom";
import { extractErrorMessage } from "../api/axiosClient";
import { eventsApi } from "../api/eventsApi";
import AdminEventForm from "../components/AdminEventForm";
import StatusBanner from "../components/StatusBanner";

export default function ListEventPage() {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [createdEvent, setCreatedEvent] = useState(null);

  const handleSubmit = async (payload) => {
    setSubmitting(true);
    setError("");
    setCreatedEvent(null);
    try {
      const created = await eventsApi.submitUserEvent(payload);
      setCreatedEvent(created);
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to list event."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">List Your Event</h1>
          <p className="mt-1 text-sm text-slate-600">
            Publish your upcoming event directly to OnShow so attendees can discover and book tickets.
          </p>
        </div>
        <Link to="/" className="text-sm font-semibold text-indigo-600 hover:underline">
          &larr; Back to Home
        </Link>
      </div>

      <div className="mb-4 space-y-3">
        <StatusBanner type="error" message={error} onDismiss={() => setError("")} />
        {createdEvent && (
          <StatusBanner
            type="success"
            message={`Event '${createdEvent.name}' (${createdEvent.event_code}) has been listed and is now live!`}
            onDismiss={() => setCreatedEvent(null)}
          />
        )}
      </div>

      {createdEvent && (
        <div className="mb-5 flex flex-wrap gap-3">
          <Link
            to={`/events/${createdEvent.id}`}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            View Listed Event
          </Link>
          <Link
            to="/"
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Go to Homepage
          </Link>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <AdminEventForm onSubmit={handleSubmit} submitting={submitting} />
      </div>
    </section>
  );
}
