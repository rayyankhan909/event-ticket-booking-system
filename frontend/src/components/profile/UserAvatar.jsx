export function getInitials(fullName) {
  const parts = (fullName || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function UserAvatar({ fullName, size = "sm", showOnlineDot = false }) {
  const sizeClass =
    size === "lg"
      ? "h-12 w-12 text-base"
      : size === "md"
      ? "h-10 w-10 text-sm"
      : "h-8 w-8 text-xs";

  return (
    <span className="relative inline-flex shrink-0">
      <span
        className={`flex items-center justify-center rounded-full bg-gradient-to-br from-[#2d1065] via-[#4b1d96] to-[#f25c3b] font-bold text-white ring-2 ring-violet-200 ${sizeClass}`}
        aria-hidden="true"
      >
        {getInitials(fullName)}
      </span>
      {showOnlineDot && (
        <span
          className="absolute right-0 top-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-500"
          aria-hidden="true"
        />
      )}
    </span>
  );
}
