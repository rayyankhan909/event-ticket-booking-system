export default function StatusBanner({ type = "info", message, onDismiss }) {
  if (!message) return null;

  const styles = {
    error: "border-rose-200 bg-rose-50 text-rose-800",
    success: "border-emerald-200 bg-emerald-50 text-emerald-800",
    info: "border-indigo-200 bg-indigo-50 text-indigo-800",
  };

  const role = type === "error" ? "alert" : "status";

  return (
    <div
      role={role}
      className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${styles[type] || styles.info}`}
    >
      <span>{message}</span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="rounded px-2 py-0.5 text-xs opacity-75 hover:opacity-100"
          aria-label="Dismiss message"
        >
          Dismiss
        </button>
      )}
    </div>
  );
}
