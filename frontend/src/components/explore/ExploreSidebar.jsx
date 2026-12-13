import { useState } from "react";
import {
  EXPLORE_DATE_OPTIONS,
  EXPLORE_FORMAT_OPTIONS,
  EXPLORE_PRICE_OPTIONS,
  EXPLORE_SIDEBAR_CATEGORIES,
} from "../../utils/exploreFilters";

function FilterAccordion({ title, isOpen, onToggle, children, borderTop = true }) {
  return (
    <div className={borderTop ? "border-t border-slate-100 pt-4" : ""}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="flex w-full items-center justify-between text-left text-xs font-bold text-slate-900 hover:text-violet-700"
      >
        <span>{title}</span>
        <svg
          viewBox="0 0 20 20"
          className={`h-4 w-4 text-slate-500 transition-transform ${isOpen ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden="true"
        >
          <path d="m6 8 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {isOpen && <div className="mt-3 space-y-2">{children}</div>}
    </div>
  );
}

function CheckboxRow({ checked, onChange, label, count }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-slate-700 hover:text-slate-900">
      <span className="flex min-w-0 items-center gap-2">
        <input
          type="checkbox"
          aria-label={label}
          checked={checked}
          onChange={onChange}
          className="h-3.5 w-3.5 rounded border-slate-300 text-violet-600 focus:ring-violet-500"
        />
        <span className="truncate">{label}</span>
      </span>
      {count !== undefined && (
        <span className="shrink-0 text-[11px] font-medium text-slate-400">({count})</span>
      )}
    </label>
  );
}

export default function ExploreSidebar({
  counts,
  countsReady,
  selectedCategories,
  onToggleCategory,
  selectedDates,
  onToggleDate,
  dateStart,
  dateEnd,
  onDateRangeChange,
  selectedPrices,
  onTogglePrice,
  selectedVenues,
  onToggleVenue,
  selectedFormats,
  onToggleFormat,
  hasActiveFilters,
  onClearFilters,
}) {
  const [openSections, setOpenSections] = useState({
    category: true,
    date: true,
    price: true,
    venue: false,
    format: true,
  });

  const toggleSection = (key) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <aside className="w-full shrink-0 lg:w-64">
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        {hasActiveFilters && (
          <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Active Filters
            </span>
            <button
              type="button"
              onClick={onClearFilters}
              className="text-xs font-semibold text-violet-700 hover:underline"
            >
              Clear All
            </button>
          </div>
        )}

        <div className="space-y-4">
          <FilterAccordion
            title="Category"
            isOpen={openSections.category}
            onToggle={() => toggleSection("category")}
            borderTop={false}
          >
            {EXPLORE_SIDEBAR_CATEGORIES.map((item) => (
              <CheckboxRow
                key={item.key}
                label={item.label}
                checked={selectedCategories.includes(item.key)}
                onChange={() => onToggleCategory(item.key)}
                count={countsReady ? counts.categories[item.key] : undefined}
              />
            ))}
          </FilterAccordion>

          <FilterAccordion
            title="Date"
            isOpen={openSections.date}
            onToggle={() => toggleSection("date")}
          >
            {EXPLORE_DATE_OPTIONS.map((item) => (
              <CheckboxRow
                key={item.key}
                label={item.label}
                checked={selectedDates.includes(item.key)}
                onChange={() => onToggleDate(item.key)}
                count={
                  countsReady && item.key !== "range" ? counts.dates[item.key] : undefined
                }
              />
            ))}

            {selectedDates.includes("range") && (
              <div className="mt-2 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                <div>
                  <label
                    htmlFor="explore-date-start"
                    className="block text-[10px] font-semibold uppercase text-slate-500"
                  >
                    From
                  </label>
                  <input
                    id="explore-date-start"
                    type="date"
                    value={dateStart}
                    onChange={(e) => onDateRangeChange({ dateStart: e.target.value, dateEnd })}
                    className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800 focus:border-violet-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="explore-date-end"
                    className="block text-[10px] font-semibold uppercase text-slate-500"
                  >
                    To
                  </label>
                  <input
                    id="explore-date-end"
                    type="date"
                    value={dateEnd}
                    onChange={(e) => onDateRangeChange({ dateStart, dateEnd: e.target.value })}
                    className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800 focus:border-violet-500 focus:outline-none"
                  />
                </div>
              </div>
            )}
          </FilterAccordion>

          <FilterAccordion
            title="Price"
            isOpen={openSections.price}
            onToggle={() => toggleSection("price")}
          >
            {EXPLORE_PRICE_OPTIONS.map((item) => (
              <CheckboxRow
                key={item.key}
                label={item.label}
                checked={selectedPrices.includes(item.key)}
                onChange={() => onTogglePrice(item.key)}
                count={countsReady ? counts.prices[item.key] : undefined}
              />
            ))}
          </FilterAccordion>

          <FilterAccordion
            title="Venue/City"
            isOpen={openSections.venue}
            onToggle={() => toggleSection("venue")}
          >
            {counts.venues.length === 0 ? (
              <p className="text-[11px] text-slate-400">No upcoming venues available yet.</p>
            ) : (
              <div className="max-h-44 space-y-2 overflow-y-auto pr-1">
                {counts.venues.map((venueItem) => (
                  <CheckboxRow
                    key={venueItem.key}
                    label={venueItem.label}
                    checked={selectedVenues.includes(venueItem.key)}
                    onChange={() => onToggleVenue(venueItem.key)}
                    count={countsReady ? venueItem.count : undefined}
                  />
                ))}
              </div>
            )}
          </FilterAccordion>

          <FilterAccordion
            title="Format"
            isOpen={openSections.format}
            onToggle={() => toggleSection("format")}
          >
            {EXPLORE_FORMAT_OPTIONS.map((item) => (
              <CheckboxRow
                key={item.key}
                label={item.label}
                checked={selectedFormats.includes(item.key)}
                onChange={() => onToggleFormat(item.key)}
                count={countsReady ? counts.formats[item.key] : undefined}
              />
            ))}
          </FilterAccordion>
        </div>
      </div>
    </aside>
  );
}
