import { useMemo, useRef, useState } from "react";
import SeatTooltip from "./SeatTooltip";

function getSeatColors(seat, isSelected) {
  if (seat.status === "BOOKED") {
    return "border-slate-300 bg-slate-300 text-slate-500 cursor-not-allowed opacity-75";
  }
  if (seat.status === "RESERVED" && !seat.reserved_by_me) {
    return "border-dashed border-amber-500 bg-amber-100 text-amber-800 cursor-not-allowed";
  }
  if (isSelected) {
    const base =
      seat.seat_category === "vip"
        ? "bg-rose-500 text-white"
        : seat.seat_category === "standard"
        ? "bg-amber-500 text-white"
        : "bg-violet-600 text-white";
    return `${base} border-violet-900 ring-2 ring-violet-600 ring-offset-2 shadow-md`;
  }
  if (seat.seat_category === "vip") {
    return "border-rose-600 bg-rose-500 text-white hover:brightness-110";
  }
  if (seat.seat_category === "standard") {
    return "border-amber-600 bg-amber-500 text-white hover:brightness-110";
  }
  return "border-violet-700 bg-violet-600 text-white hover:brightness-110";
}

function getSectionLabelColor(category) {
  if (category === "vip") return "text-rose-600";
  if (category === "standard") return "text-amber-700";
  return "text-violet-700";
}

export default function SeatMapCanvas({
  venueName,
  seats,
  selectedIds,
  onToggleSeat,
  onClearSelection,
}) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [panMode, setPanMode] = useState(false);
  const [dragging, setDragging] = useState(null);
  const [hoveredSeat, setHoveredSeat] = useState(null);
  const [tooltipPos, setTooltipPos] = useState(null);
  const viewportRef = useRef(null);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const groupedSections = useMemo(() => {
    const sectionMap = new Map();
    for (const seat of seats || []) {
      const secKey = seat.section_name;
      if (!sectionMap.has(secKey)) {
        sectionMap.set(secKey, {
          name: seat.section_name,
          category: seat.seat_category,
          rowsMap: new Map(),
        });
      }
      const sec = sectionMap.get(secKey);
      if (!sec.rowsMap.has(seat.row_label)) {
        sec.rowsMap.set(seat.row_label, []);
      }
      sec.rowsMap.get(seat.row_label).push(seat);
    }
    return Array.from(sectionMap.values()).map((sec) => ({
      name: sec.name,
      category: sec.category,
      rows: Array.from(sec.rowsMap.entries()).map(([rowLabel, rowSeats]) => ({
        rowLabel,
        seats: rowSeats,
      })),
    }));
  }, [seats]);

  const showTooltipForSeat = (seat, element) => {
    setHoveredSeat(seat);
    if (!element || !viewportRef.current) return;
    const viewportRect = viewportRef.current.getBoundingClientRect();
    const seatRect = element.getBoundingClientRect();
    if (!viewportRect.width && !seatRect.width) {
      setTooltipPos({ x: 0, y: 0, placeBelow: true });
      return;
    }
    const centerX =
      seatRect.left - viewportRect.left + viewportRef.current.scrollLeft + seatRect.width / 2;
    const topRel = seatRect.top - viewportRect.top + viewportRef.current.scrollTop;
    const placeBelow = topRel < 130;
    const clampedX = Math.max(115, Math.min(viewportRef.current.clientWidth - 115, centerX));
    setTooltipPos({
      x: clampedX,
      y: placeBelow ? topRel + seatRect.height + 10 : topRel - 10,
      placeBelow,
    });
  };

  const clearHover = () => {
    setHoveredSeat(null);
  };

  const handleZoomIn = () => setZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))));
  const handleZoomOut = () => setZoom((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))));
  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const nudgePan = (dx, dy) => {
    setPan((prev) => ({
      x: Math.max(-220, Math.min(220, prev.x + dx)),
      y: Math.max(-160, Math.min(160, prev.y + dy)),
    }));
  };

  const handleMouseDown = (e) => {
    if (!panMode) return;
    setDragging({ startX: e.clientX - pan.x, startY: e.clientY - pan.y });
  };

  const handleMouseMove = (e) => {
    if (!dragging) return;
    setPan({
      x: Math.max(-220, Math.min(220, e.clientX - dragging.startX)),
      y: Math.max(-160, Math.min(160, e.clientY - dragging.startY)),
    });
  };

  const stopDragging = () => setDragging(null);

  if (!seats || seats.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <p className="text-sm font-bold text-slate-700">No seats configured for this event yet.</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
      {/* Top Bar: Fixed height, zero layout jump */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="hidden rounded-xl border border-slate-200 bg-slate-50 p-2 shadow-2xs sm:block">
            <svg viewBox="0 0 88 56" className="h-12 w-20" aria-hidden="true">
              <path d="M24 6 Q44 20 64 6 Z" fill="#cbd5e1" />
              <path d="M16 14 Q44 34 72 14 L67 22 Q44 40 21 22 Z" fill="#f43f5e" />
              <path d="M10 24 Q44 47 78 24 L73 32 Q44 53 15 32 Z" fill="#f59e0b" />
              <path d="M4 34 Q44 58 84 34 L79 42 Q44 62 9 42 Z" fill="#7c3aed" />
            </svg>
          </div>
          <div>
            <p className="text-xs font-bold text-slate-800">{venueName}</p>
            <p className="text-[11px] text-slate-500">
              {groupedSections.length} section{groupedSections.length === 1 ? "" : "s"} &bull; Zoom{" "}
              {Math.round(zoom * 100)}%
            </p>
            <div className="mt-2 inline-flex flex-wrap items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              <button
                type="button"
                aria-label="Zoom in"
                onClick={handleZoomIn}
                className="rounded-md px-2.5 py-1 font-bold text-slate-700 hover:bg-white hover:text-violet-700"
              >
                +
              </button>
              <button
                type="button"
                aria-label="Zoom out"
                onClick={handleZoomOut}
                className="rounded-md px-2.5 py-1 font-bold text-slate-700 hover:bg-white hover:text-violet-700"
              >
                &minus;
              </button>
              <button
                type="button"
                aria-label="Reset view"
                onClick={handleResetView}
                className="rounded-md px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-white hover:text-violet-700"
              >
                Reset
              </button>
              <button
                type="button"
                aria-label="Toggle pan mode"
                aria-pressed={panMode}
                onClick={() => setPanMode((p) => !p)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                  panMode ? "bg-violet-600 text-white" : "text-slate-600 hover:bg-white"
                }`}
              >
                Pan
              </button>
              {selectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={onClearSelection}
                  className="rounded-md px-2.5 py-1 text-[11px] font-semibold text-rose-600 hover:bg-white"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>

        <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[11px] text-slate-500">
          Hover or tap any seat to inspect price, row, and availability.
        </p>
      </div>

      {/* Pan nudge controls on small screens / pan mode */}
      {panMode && (
        <div className="mb-3 flex items-center justify-center gap-2 text-[11px] text-slate-600">
          <span>Drag map or pan:</span>
          <button
            type="button"
            onClick={() => nudgePan(30, 0)}
            className="rounded border border-slate-200 px-2 py-0.5 hover:bg-slate-50"
          >
            &larr;
          </button>
          <button
            type="button"
            onClick={() => nudgePan(-30, 0)}
            className="rounded border border-slate-200 px-2 py-0.5 hover:bg-slate-50"
          >
            &rarr;
          </button>
          <button
            type="button"
            onClick={() => nudgePan(0, 30)}
            className="rounded border border-slate-200 px-2 py-0.5 hover:bg-slate-50"
          >
            &uarr;
          </button>
          <button
            type="button"
            onClick={() => nudgePan(0, -30)}
            className="rounded border border-slate-200 px-2 py-0.5 hover:bg-slate-50"
          >
            &darr;
          </button>
        </div>
      )}

      {/* Interactive Stage & Radial Seating Viewport */}
      <div
        ref={viewportRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={stopDragging}
        onMouseLeave={() => {
          stopDragging();
          clearHover();
        }}
        className={`relative overflow-auto rounded-2xl border border-slate-100 bg-gradient-to-b from-slate-50/70 to-white px-4 pb-10 pt-4 ${
          panMode ? "cursor-grab active:cursor-grabbing" : ""
        }`}
      >
        {/* Smooth Floating Overlay Tooltip (pointer-events-none: never steals hover or shifts layout) */}
        <div
          aria-hidden={!hoveredSeat}
          style={
            tooltipPos
              ? {
                  left: `${tooltipPos.x}px`,
                  top: `${tooltipPos.y}px`,
                  transform: tooltipPos.placeBelow
                    ? "translate(-50%, 0)"
                    : "translate(-50%, -100%)",
                }
              : { left: "50%", top: "12px", transform: "translateX(-50%)" }
          }
          className={`pointer-events-none absolute z-30 transition-all duration-150 ease-out ${
            hoveredSeat ? "opacity-100 scale-100" : "opacity-0 scale-95"
          }`}
        >
          {hoveredSeat && (
            <SeatTooltip seat={hoveredSeat} isSelected={selectedSet.has(hoveredSeat.id)} />
          )}
        </div>

        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: "top center",
          }}
          className="mx-auto flex min-w-max flex-col items-center transition-transform duration-150 ease-out"
        >
          {/* Curved Stage Header */}
          <div className="mb-6 flex w-64 flex-col items-center justify-center rounded-b-full border border-t-0 border-slate-300 bg-gradient-to-b from-slate-200 via-slate-100 to-white px-8 pb-4 pt-3 text-center shadow-xs sm:w-80">
            <span className="text-base font-extrabold tracking-widest text-slate-800">STAGE</span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Curved Main Stage
            </span>
          </div>

          {/* Configured Sections */}
          <div className="space-y-6" onMouseLeave={clearHover}>
            {groupedSections.map((section) => (
              <div key={section.name} className="flex flex-col items-center space-y-2">
                <p
                  className={`text-xs font-extrabold tracking-wide ${getSectionLabelColor(
                    section.category
                  )}`}
                >
                  {section.name}
                </p>

                <div className="space-y-2">
                  {section.rows.map((row) => {
                    const count = row.seats.length;
                    const mid = (count - 1) / 2;
                    return (
                      <div key={`${section.name}-${row.rowLabel}`} className="flex items-center gap-2">
                        <span className="w-7 text-right font-mono text-[10px] font-bold text-slate-400">
                          {row.rowLabel}
                        </span>
                        <div className="flex items-center gap-1.5 sm:gap-2">
                          {row.seats.map((seat, idx) => {
                            const isSelected = selectedSet.has(seat.id);
                            const isUnavailable =
                              seat.status === "BOOKED" ||
                              (seat.status === "RESERVED" && !seat.reserved_by_me);
                            const dist = mid === 0 ? 0 : Math.abs(idx - mid) / Math.max(mid, 1);
                            const curveDrop = Math.round(dist * dist * 8);

                            return (
                              <span
                                key={seat.id}
                                onMouseEnter={(e) => showTooltipForSeat(seat, e.currentTarget)}
                                style={{ marginBottom: `${curveDrop}px` }}
                                className="inline-flex"
                              >
                                <button
                                  type="button"
                                  disabled={isUnavailable}
                                  onFocus={(e) => showTooltipForSeat(seat, e.currentTarget)}
                                  onClick={(e) => {
                                    showTooltipForSeat(seat, e.currentTarget);
                                    if (!isUnavailable) {
                                      onToggleSeat(seat);
                                    }
                                  }}
                                  aria-label={`${seat.section_name} Row ${seat.row_label} Seat ${seat.seat_number}`}
                                  aria-pressed={isSelected}
                                  className={`flex h-6 w-6 items-center justify-center rounded-md border-2 text-[10px] font-bold transition-colors duration-150 sm:h-7 sm:w-7 ${getSeatColors(
                                    seat,
                                    isSelected
                                  )}`}
                                >
                                  {seat.seat_number}
                                </button>
                              </span>
                            );
                          })}
                        </div>
                        <span className="w-7 font-mono text-[10px] font-bold text-slate-400">
                          {row.rowLabel}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
