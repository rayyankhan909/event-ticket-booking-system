import { formatINR } from "../../utils/formatters";

export function parseRowLabels(raw) {
  return String(raw || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function normalizeSeatingSections(sections) {
  return sections.map((sec) => ({
    name: sec.name.trim(),
    category: sec.category || "standard",
    rows: Array.isArray(sec.rows) ? sec.rows : parseRowLabels(sec.rowsText),
    seats_per_row: Number(sec.seats_per_row),
    price: Number(sec.price || 0).toFixed(2),
  }));
}

export function validateSeatingSections(sections) {
  if (!Array.isArray(sections) || sections.length === 0) {
    return { error: "Please configure at least one seating section." };
  }
  const seenNames = new Set();
  let totalCapacity = 0;
  let lowestPrice = Infinity;

  for (const sec of sections) {
    const name = String(sec.name || "").trim();
    if (!name) return { error: "Every seating section must have a section name." };
    const lowerName = name.toLowerCase();
    if (seenNames.has(lowerName)) {
      return { error: `Duplicate section name '${name}'.` };
    }
    seenNames.add(lowerName);

    const rows = Array.isArray(sec.rows) ? sec.rows : parseRowLabels(sec.rowsText);
    if (rows.length === 0) {
      return { error: `Section '${name}' must include at least one row label (e.g. A, B).` };
    }
    const rowSet = new Set();
    for (const r of rows) {
      if (rowSet.has(r.toLowerCase())) {
        return { error: `Duplicate row '${r}' in section '${name}'.` };
      }
      rowSet.add(r.toLowerCase());
    }

    const perRow = Number(sec.seats_per_row);
    if (!Number.isInteger(perRow) || perRow < 1 || perRow > 200) {
      return { error: `Seats per row in '${name}' must be a whole number from 1 to 200.` };
    }
    const price = Number(sec.price);
    if (sec.price === "" || Number.isNaN(price) || price < 0) {
      return { error: `Section price in '${name}' must be 0 or greater.` };
    }

    totalCapacity += rows.length * perRow;
    if (price < lowestPrice) lowestPrice = price;
  }

  return {
    error: "",
    totalCapacity,
    lowestPrice: Number.isFinite(lowestPrice) ? lowestPrice : 0,
    serialized: sections.map((sec) => ({
      name: String(sec.name).trim(),
      category: sec.category || "standard",
      rows: Array.isArray(sec.rows) ? sec.rows : parseRowLabels(sec.rowsText),
      seats_per_row: Number(sec.seats_per_row),
      price: Number(sec.price).toFixed(2),
    })),
  };
}

export default function SeatingConfigBuilder({
  seatingType,
  onSeatingTypeChange,
  sections,
  onSectionsChange,
}) {
  const handleFieldChange = (idx, field, value) => {
    onSectionsChange(
      sections.map((sec, i) => (i === idx ? { ...sec, [field]: value } : sec))
    );
  };

  const handleAddSection = () => {
    onSectionsChange([
      ...sections,
      {
        name: `Section ${sections.length + 1}`,
        category: "economical",
        rowsText: "D, E",
        seats_per_row: "10",
        price: "799",
      },
    ]);
  };

  const handleRemoveSection = (idx) => {
    if (sections.length <= 1) return;
    onSectionsChange(sections.filter((_, i) => i !== idx));
  };

  const summary = sections.reduce(
    (acc, sec) => {
      const rows = Array.isArray(sec.rows) ? sec.rows : parseRowLabels(sec.rowsText);
      const count = rows.length * (Number(sec.seats_per_row) || 0);
      return acc + Math.max(0, count);
    },
    0
  );

  return (
    <div className="space-y-4">
      <div>
        <span className="block text-xs font-semibold text-slate-700">Seating Arrangement</span>
        <div className="mt-1.5 inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
          <button
            type="button"
            onClick={() => onSeatingTypeChange("general_admission")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              seatingType === "general_admission"
                ? "bg-white text-violet-700 shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            General Admission
          </button>
          <button
            type="button"
            onClick={() => onSeatingTypeChange("assigned")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              seatingType === "assigned"
                ? "bg-white text-violet-700 shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Assigned Seating
          </button>
        </div>
      </div>

      {seatingType === "assigned" && (
        <div className="space-y-4">
          <div className="space-y-3">
            {sections.map((sec, idx) => (
              <div
                key={idx}
                className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-12"
              >
                <div className="sm:col-span-3">
                  <label
                    htmlFor={`sec-name-${idx}`}
                    className="block text-[11px] font-semibold text-slate-600"
                  >
                    Section Name
                  </label>
                  <input
                    id={`sec-name-${idx}`}
                    aria-label="Section Name"
                    type="text"
                    value={sec.name}
                    onChange={(e) => handleFieldChange(idx, "name", e.target.value)}
                    placeholder="VIP Section"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor={`sec-cat-${idx}`}
                    className="block text-[11px] font-semibold text-slate-600"
                  >
                    Category
                  </label>
                  <select
                    id={`sec-cat-${idx}`}
                    aria-label="Seat Category"
                    value={sec.category}
                    onChange={(e) => handleFieldChange(idx, "category", e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                  >
                    <option value="vip">VIP</option>
                    <option value="standard">Standard</option>
                    <option value="economical">Economical</option>
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <label
                    htmlFor={`sec-rows-${idx}`}
                    className="block text-[11px] font-semibold text-slate-600"
                  >
                    Row Labels (comma separated)
                  </label>
                  <input
                    id={`sec-rows-${idx}`}
                    aria-label="Row Labels"
                    type="text"
                    value={sec.rowsText ?? (Array.isArray(sec.rows) ? sec.rows.join(", ") : "")}
                    onChange={(e) => handleFieldChange(idx, "rowsText", e.target.value)}
                    placeholder="A, B, C"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor={`sec-per-row-${idx}`}
                    className="block text-[11px] font-semibold text-slate-600"
                  >
                    Seats / Row
                  </label>
                  <input
                    id={`sec-per-row-${idx}`}
                    aria-label="Seats per Row"
                    type="number"
                    min="1"
                    max="200"
                    value={sec.seats_per_row}
                    onChange={(e) => handleFieldChange(idx, "seats_per_row", e.target.value)}
                    placeholder="10"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                  />
                </div>

                <div className="flex items-end gap-1.5 sm:col-span-2">
                  <div className="flex-1">
                    <label
                      htmlFor={`sec-price-${idx}`}
                      className="block text-[11px] font-semibold text-slate-600"
                    >
                      Price (₹)
                    </label>
                    <input
                      id={`sec-price-${idx}`}
                      aria-label="Section Price"
                      type="number"
                      min="0"
                      step="0.01"
                      value={sec.price}
                      onChange={(e) => handleFieldChange(idx, "price", e.target.value)}
                      placeholder="2999"
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveSection(idx)}
                    disabled={sections.length <= 1}
                    aria-label="Remove section"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-rose-600 disabled:opacity-30"
                  >
                    &times;
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleAddSection}
              className="rounded-lg border border-violet-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-50"
            >
              + Add Seating Section
            </button>
            <span className="text-xs font-bold text-slate-700">
              Configured Capacity: <strong className="text-violet-700">{summary} seats</strong>
            </span>
          </div>

          {/* Live Seating Layout Preview */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-700">
              Seating Layout Preview
            </p>
            <div className="mt-2.5 space-y-2">
              {sections.map((sec, idx) => {
                const rows = Array.isArray(sec.rows) ? sec.rows : parseRowLabels(sec.rowsText);
                const perRow = Number(sec.seats_per_row) || 0;
                const dotColor =
                  sec.category === "vip"
                    ? "bg-rose-500"
                    : sec.category === "standard"
                    ? "bg-amber-500"
                    : "bg-violet-600";
                return (
                  <div
                    key={idx}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs"
                  >
                    <span className="flex items-center gap-2 font-semibold text-slate-800">
                      <span className={`h-2.5 w-2.5 rounded-full ${dotColor}`} aria-hidden="true" />
                      {sec.name || "Section"} ({rows.length} rows &times; {perRow} seats)
                    </span>
                    <span className="font-bold text-slate-900">
                      {formatINR(sec.price || 0)} &bull; Rows {rows.join(", ") || "—"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
