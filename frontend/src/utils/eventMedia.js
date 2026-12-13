const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:8000").replace(
  /\/+$/,
  ""
);

export const LOGO_IMAGE = "/images/logo/onshow-logo.png";
export const AUTH_SIDE_IMAGE = "/images/auth/login-side.png";
export const HERO_IMAGE = "/images/hero/live-moments.png";
export const VENUE_DEFAULT_IMAGE = "/images/venues/venue-default.png";

const CATEGORY_THEMES = {
  concert: {
    label: "Concert & Music",
    bg: "from-violet-950 via-purple-900 to-fuchsia-900",
    image: "/images/categories/concert.png",
  },
  conference: {
    label: "Summit & Expo",
    bg: "from-slate-900 via-indigo-950 to-blue-900",
    image: "/images/categories/conference.png",
  },
  sports: {
    label: "Live Sports",
    bg: "from-emerald-950 via-teal-900 to-cyan-950",
    image: "/images/categories/sports.png",
  },
  theatre: {
    label: "Comedy & Theatre",
    bg: "from-rose-950 via-red-900 to-amber-950",
    image: "/images/categories/theatre.png",
  },
};

export function getCategoryTheme(category) {
  return CATEGORY_THEMES[category] || CATEGORY_THEMES.concert;
}

export function resolveEventImageUrl(bannerImage, category) {
  const fallback = getCategoryTheme(category).image;
  if (typeof bannerImage !== "string") return fallback;
  const trimmed = bannerImage.trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith("/uploads/")) {
    return `${API_BASE_URL}${trimmed}`;
  }
  return trimmed;
}

export function applyImageFallback(eventOrElement, category) {
  const img = eventOrElement?.currentTarget || eventOrElement;
  if (!img) return;
  const fallback = getCategoryTheme(category).image;
  const currentSrc = img.getAttribute("src") || "";
  if (!img.dataset.fallbackApplied && currentSrc !== fallback) {
    img.dataset.fallbackApplied = "1";
    img.src = fallback;
    return;
  }
  img.style.display = "none";
}

export const TOP_CITIES = [
  {
    name: "Mumbai",
    query: "Mumbai",
    gradient: "from-amber-700 via-orange-800 to-slate-900",
    image: "/images/cities/mumbai.png",
  },
  {
    name: "Delhi NCR",
    query: "Delhi",
    gradient: "from-rose-800 via-amber-800 to-slate-900",
    image: "/images/cities/delhi-ncr.png",
  },
  {
    name: "Bengaluru",
    query: "Bengaluru",
    gradient: "from-emerald-800 via-teal-900 to-slate-900",
    image: "/images/cities/bengaluru.png",
  },
  {
    name: "Hyderabad",
    query: "Hyderabad",
    gradient: "from-indigo-800 via-violet-900 to-slate-900",
    image: "/images/cities/hyderabad.png",
  },
  {
    name: "Pune",
    query: "Pune",
    gradient: "from-orange-700 via-rose-800 to-slate-900",
    image: "/images/cities/pune.png",
  },
  {
    name: "Goa",
    query: "Goa",
    gradient: "from-cyan-700 via-amber-600 to-slate-900",
    image: "/images/cities/goa.png",
  },
  {
    name: "Chennai",
    query: "Chennai",
    gradient: "from-sky-800 via-blue-900 to-slate-900",
    image: "/images/cities/chennai.png",
  },
  {
    name: "Kolkata",
    query: "Kolkata",
    gradient: "from-amber-800 via-stone-800 to-slate-900",
    image: "/images/cities/kolkata.png",
  },
];

export const EXPLORE_CATEGORIES = [
  {
    title: "Music Concerts",
    category: "concert",
    q: "",
    gradient: "from-purple-900 via-indigo-900 to-fuchsia-800",
    image: "/images/categories/concert.png",
  },
  {
    title: "Comedy Shows",
    category: "theatre",
    q: "",
    gradient: "from-rose-900 via-red-950 to-amber-900",
    image: "/images/categories/theatre.png",
  },
  {
    title: "Sports & Fitness",
    category: "sports",
    q: "",
    gradient: "from-emerald-900 via-teal-900 to-slate-900",
    image: "/images/categories/sports.png",
  },
  {
    title: "Workshops & Classes",
    category: "conference",
    q: "",
    gradient: "from-slate-800 via-zinc-900 to-indigo-950",
    image: "/images/categories/conference.png",
  },
  {
    title: "Theatre & Arts",
    category: "theatre",
    q: "",
    gradient: "from-red-900 via-rose-950 to-stone-900",
    image: "/images/categories/theatre.png",
  },
  {
    title: "Food & Flea Festivals",
    category: "",
    q: "Festival",
    gradient: "from-amber-800 via-orange-900 to-stone-900",
    image: "/images/categories/festivals.png",
  },
];
