import {
  EXPLORE_CATEGORY_CHIPS,
  EXPLORE_SORT_OPTIONS,
} from "../../utils/exploreFilters";

export default function ExploreControlsBar({
  activeChipKey,
  onSelectChip,
  sortBy,
  onSortChange,
  viewMode,
  onViewModeChange,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Category quick filters">
        {EXPLORE_CATEGORY_CHIPS.map((chip) => {
          const isActive = activeChipKey === chip.key;
          return (
            <button
              key={chip.key}
              type="button"
              onClick={() => onSelectChip(chip)}
              aria-pressed={isActive}
              className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
                isActive
                  ? "border-violet-600 bg-violet-600 text-white shadow-xs"
                  : "border-slate-200 bg-white text-slate-700 hover:border-violet-300 hover:text-violet-700"
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2.5">
        <div className="relative flex items-center rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 shadow-2xs">
          <span className="mr-1.5 text-slate-500">Sort by:</span>
          <select
            aria-label="Sort events"
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value)}
            className="cursor-pointer bg-transparent font-semibold text-slate-900 focus:outline-none"
          >
            {EXPLORE_SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div
          className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5"
          role="group"
          aria-label="View mode"
        >
          <button
            type="button"
            onClick={() => onViewModeChange("grid")}
            aria-label="Grid view"
            aria-pressed={viewMode === "grid"}
            className={`rounded-md p-1.5 transition ${
              viewMode === "grid"
                ? "bg-white text-violet-700 shadow-2xs"
                : "text-slate-400 hover:text-slate-700"
            }`}
          >
            <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor" aria-hidden="true">
              <path d="M3 4.5A1.5 1.5 0 0 1 4.5 3h3A1.5 1.5 0 0 1 9 4.5v3A1.5 1.5 0 0 1 7.5 9h-3A1.5 1.5 0 0 1 3 7.5v-3Zm8 0A1.5 1.5 0 0 1 12.5 3h3A1.5 1.5 0 0 1 17 4.5v3A1.5 1.5 0 0 1 15.5 9h-3A1.5 1.5 0 0 1 11 7.5v-3Zm-8 8A1.5 1.5 0 0 1 4.5 11h3A1.5 1.5 0 0 1 9 12.5v3A1.5 1.5 0 0 1 7.5 17h-3A1.5 1.5 0 0 1 3 15.5v-3Zm8 0A1.5 1.5 0 0 1 12.5 11h3A1.5 1.5 0 0 1 17 12.5v3a1.5 1.5 0 0 1-1.5 1.5h-3a1.5 1.5 0 0 1-1.5-1.5v-3Z" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange("list")}
            aria-label="List view"
            aria-pressed={viewMode === "list"}
            className={`rounded-md p-1.5 transition ${
              viewMode === "list"
                ? "bg-white text-violet-700 shadow-2xs"
                : "text-slate-400 hover:text-slate-700"
            }`}
          >
            <svg
              viewBox="0 0 20 20"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              <path d="M4 5h12M4 10h12M4 15h12" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
