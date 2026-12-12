import { HERO_IMAGE } from "../../utils/eventMedia";

const CATEGORY_NAV_ITEMS = [
  { key: "concert", label: "Concerts", category: "concert", q: "" },
  { key: "standup", label: "Stand-up", category: "theatre", q: "" },
  { key: "workshops", label: "Workshops", category: "conference", q: "" },
  { key: "business", label: "Business", category: "conference", q: "" },
  { key: "sports", label: "Sports", category: "sports", q: "" },
  { key: "festivals", label: "Festivals", category: "", q: "Festival" },
  { key: "exhibitions", label: "Exhibitions", category: "", q: "Fair" },
  { key: "cultural", label: "Cultural", category: "theatre", q: "" },
];

function CategoryGlyph({ itemKey }) {
  const cls = "h-5 w-5 text-violet-700";
  switch (itemKey) {
    case "concert":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M9 18V5l12-2v13" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="6" cy="18" r="3" />
          <circle cx="18" cy="16" r="3" />
        </svg>
      );
    case "standup":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="9" y="2" width="6" height="11" rx="3" />
          <path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8" strokeLinecap="round" />
        </svg>
      );
    case "workshops":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case "business":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="2" y="7" width="20" height="14" rx="2" />
          <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
        </svg>
      );
    case "sports":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="12" cy="12" r="9" />
          <path d="m12 7 3.5 2.5-1.3 4h-4.4L8.5 9.5 12 7Z" />
        </svg>
      );
    case "festivals":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M12 3c2 3 3 5.5 3 8a3 3 0 0 1-6 0c0-2.5 1-5 3-8Z" />
          <path d="M5 13c3 0 5.5 1.5 7 4-3 1-6.5.5-7-4ZM19 13c-3 0-5.5 1.5-7 4 3 1 6.5.5 7-4Z" />
        </svg>
      );
    case "exhibitions":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="3" y="5" width="18" height="15" rx="2" />
          <circle cx="12" cy="12.5" r="3.5" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M3 10h18M5 10v8M9 10v8M15 10v8M19 10v8M2 20h20M12 3 2 10h20L12 3Z" />
        </svg>
      );
  }
}

export default function HeroBanner({ activeCategoryKey, onSelectCategory, language }) {
  return (
    <section className="relative">
      <div className="relative overflow-hidden bg-gradient-to-r from-[#0e0a24] via-[#2b1055] to-[#1a0b2e] pb-16 pt-12 text-center text-white sm:pb-20 sm:pt-16">
        <img
          src={HERO_IMAGE}
          alt="Live concert stage atmosphere"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />

        <div className="relative z-10 mx-auto max-w-4xl px-4">
          <h1 className="text-3xl font-extrabold tracking-tight drop-shadow sm:text-5xl">
            {language === "EN" ? "Live the Moments" : "हर पल को खुलकर जिएं"}
          </h1>
          <p className="mt-2.5 text-xs font-medium tracking-wide text-indigo-100 sm:text-sm">
            Concerts &bull; Stand-up &bull; Workshops &bull; Sports &bull; Festivals &bull; More
          </p>
        </div>
      </div>

      {/* Floating category bar overlapping bottom edge of Hero */}
      <div className="relative z-20 mx-auto -mt-9 max-w-5xl px-4">
        <div className="grid grid-cols-4 gap-2 rounded-2xl border border-slate-100 bg-white px-3 py-3 shadow-lg sm:grid-cols-8 sm:gap-3 sm:px-6">
          {CATEGORY_NAV_ITEMS.map((item) => {
            const isActive = activeCategoryKey === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onSelectCategory(item)}
                className={`group flex flex-col items-center gap-1.5 rounded-xl px-1.5 py-2 text-center transition ${
                  isActive ? "bg-violet-50 ring-1 ring-violet-300" : "hover:bg-slate-50"
                }`}
              >
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-full transition ${
                    isActive
                      ? "bg-violet-100"
                      : "bg-slate-100 group-hover:bg-violet-50"
                  }`}
                >
                  <CategoryGlyph itemKey={item.key} />
                </span>
                <span
                  className={`text-[11px] font-semibold ${
                    isActive ? "text-violet-800" : "text-slate-700"
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
