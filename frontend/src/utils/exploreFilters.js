export const EXPLORE_SIDEBAR_CATEGORIES = [
  { key: "concerts", label: "Concerts", backendCategory: "concert", q: "" },
  { key: "comedy", label: "Comedy", backendCategory: "theatre", q: "" },
  { key: "workshops", label: "Workshops", backendCategory: "conference", q: "" },
  { key: "business", label: "Business", backendCategory: "conference", q: "" },
  { key: "sports", label: "Sports", backendCategory: "sports", q: "" },
  { key: "festivals", label: "Festivals", backendCategory: "", q: "Festival" },
  { key: "exhibitions", label: "Exhibitions", backendCategory: "", q: "Fair" },
  { key: "cultural", label: "Cultural", backendCategory: "theatre", q: "" },
];

export const EXPLORE_CATEGORY_CHIPS = [
  { key: "all", label: "All", sidebarKey: null, backendCategory: "", q: "" },
  { key: "music", label: "Music", sidebarKey: "concerts", backendCategory: "concert", q: "" },
  { key: "comedy", label: "Comedy", sidebarKey: "comedy", backendCategory: "theatre", q: "" },
  { key: "workshops", label: "Workshops", sidebarKey: "workshops", backendCategory: "conference", q: "" },
  { key: "sports", label: "Sports", sidebarKey: "sports", backendCategory: "sports", q: "" },
  { key: "festivals", label: "Festivals", sidebarKey: "festivals", backendCategory: "", q: "Festival" },
];

export const EXPLORE_DATE_OPTIONS = [
  { key: "today", label: "Today" },
  { key: "tomorrow", label: "Tomorrow" },
  { key: "weekend", label: "This Weekend" },
  { key: "range", label: "Date Range" },
];

export const EXPLORE_PRICE_OPTIONS = [
  { key: "free", label: "Free" },
  { key: "under_500", label: "Under ₹500" },
  { key: "500_2000", label: "₹500 - ₹2000" },
  { key: "over_2000", label: "Over ₹2000" },
];

export const EXPLORE_FORMAT_OPTIONS = [
  { key: "live", label: "Live" },
  { key: "online", label: "Online" },
];

export const EXPLORE_SORT_OPTIONS = [
  { value: "relevance", label: "Relevance" },
  { value: "date_asc", label: "Date: Earliest First" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
];

export const CATEGORY_BADGE_STYLES = {
  concert: "bg-violet-100 text-violet-700",
  theatre: "bg-amber-100 text-amber-800",
  conference: "bg-sky-100 text-sky-700",
  sports: "bg-emerald-100 text-emerald-700",
};

function startOfDay(date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function isSameCalendarDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function getSearchableText(event) {
  return [event?.name, event?.venue, event?.description, event?.event_code, event?.city]
    .filter(Boolean)
    .join(" ");
}

export function matchesCategoryKey(event, key) {
  const text = getSearchableText(event);
  switch (key) {
    case "concerts":
    case "music":
      return event?.category === "concert";
    case "comedy":
      return event?.category === "theatre" || /comedy|stand[\s-]?up/i.test(text);
    case "workshops":
      return event?.category === "conference" || /workshop/i.test(text);
    case "business":
      return event?.category === "conference" || /business|summit|startup|corporate/i.test(text);
    case "sports":
      return event?.category === "sports";
    case "festivals":
      return /festival/i.test(text);
    case "exhibitions":
      return /exhibition|expo|fair/i.test(text);
    case "cultural":
      return event?.category === "theatre" || /cultural|theatre|theater|arts/i.test(text);
    default:
      return true;
  }
}

export function matchesDateOption(event, dateKey, { dateStart = "", dateEnd = "" } = {}) {
  if (!event?.event_datetime) return false;
  const eventDate = new Date(event.event_datetime);
  if (Number.isNaN(eventDate.getTime())) return false;

  const now = new Date();
  const todayStart = startOfDay(now);

  if (dateKey === "today") {
    return isSameCalendarDay(eventDate, todayStart);
  }
  if (dateKey === "tomorrow") {
    const tomorrow = new Date(todayStart);
    tomorrow.setDate(tomorrow.getDate() + 1);
    return isSameCalendarDay(eventDate, tomorrow);
  }
  if (dateKey === "weekend") {
    const day = todayStart.getDay();
    const satStart = new Date(todayStart);
    if (day !== 6 && day !== 0) {
      satStart.setDate(todayStart.getDate() + (6 - day));
    }
    const sunEnd = new Date(satStart);
    if (day !== 0) {
      sunEnd.setDate(satStart.getDate() + 1);
    }
    sunEnd.setHours(23, 59, 59, 999);
    return eventDate >= satStart && eventDate <= sunEnd;
  }
  if (dateKey === "range") {
    if (!dateStart && !dateEnd) return true;
    const minTs = dateStart ? new Date(`${dateStart}T00:00:00`).getTime() : -Infinity;
    const maxTs = dateEnd ? new Date(`${dateEnd}T23:59:59.999`).getTime() : Infinity;
    const ts = eventDate.getTime();
    return ts >= minTs && ts <= maxTs;
  }
  return true;
}

export function matchesPriceBucket(event, priceKey) {
  const price = Number(event?.ticket_price ?? 0);
  switch (priceKey) {
    case "free":
      return price === 0;
    case "under_500":
      return price > 0 && price < 500;
    case "500_2000":
      return price >= 500 && price <= 2000;
    case "over_2000":
      return price > 2000;
    default:
      return true;
  }
}

export function getNormalizedFormat(event) {
  return (event?.venue_type || "").toLowerCase() === "online" ? "online" : "live";
}

export function matchesFormatKey(event, formatKey) {
  return getNormalizedFormat(event) === formatKey;
}

export function extractUniqueVenues(events = []) {
  const map = new Map();
  for (const evt of events) {
    const label = (evt?.venue || "").trim();
    if (!label) continue;
    const key = label.toLowerCase();
    if (!map.has(key)) {
      map.set(key, { key, label, count: 1 });
    } else {
      map.get(key).count += 1;
    }
  }
  return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
}

export function matchesLocation(event, selectedVenues = [], activeCity = "") {
  if (selectedVenues.length > 0) {
    const evtVenue = (event?.venue || "").trim().toLowerCase();
    if (!selectedVenues.includes(evtVenue)) return false;
  }
  if (activeCity && activeCity !== "All Cities") {
    const token = (activeCity === "Delhi NCR" ? "Delhi" : activeCity).toLowerCase();
    const haystack = [event?.city, event?.venue, event?.name].filter(Boolean).join(" ").toLowerCase();
    if (!haystack.includes(token)) return false;
  }
  return true;
}

export function computeFilterCounts(events = []) {
  const categories = {};
  for (const item of EXPLORE_SIDEBAR_CATEGORIES) {
    categories[item.key] = events.filter((evt) => matchesCategoryKey(evt, item.key)).length;
  }

  const dates = {
    today: events.filter((evt) => matchesDateOption(evt, "today")).length,
    tomorrow: events.filter((evt) => matchesDateOption(evt, "tomorrow")).length,
    weekend: events.filter((evt) => matchesDateOption(evt, "weekend")).length,
  };

  const prices = {};
  for (const item of EXPLORE_PRICE_OPTIONS) {
    prices[item.key] = events.filter((evt) => matchesPriceBucket(evt, item.key)).length;
  }

  const formats = {};
  for (const item of EXPLORE_FORMAT_OPTIONS) {
    formats[item.key] = events.filter((evt) => matchesFormatKey(evt, item.key)).length;
  }

  return {
    categories,
    dates,
    prices,
    formats,
    venues: extractUniqueVenues(events),
  };
}

export function buildBackendSearchParams({
  searchQuery = "",
  selectedCategories = [],
  selectedDates = [],
  dateStart = "",
  dateEnd = "",
  selectedPrices = [],
  selectedVenues = [],
  activeCity = "",
} = {}) {
  const params = {};
  const trimmedQ = searchQuery.trim();
  if (trimmedQ) {
    params.q = trimmedQ;
  }

  if (selectedCategories.length === 1) {
    const matched = EXPLORE_SIDEBAR_CATEGORIES.find((c) => c.key === selectedCategories[0]);
    if (matched?.backendCategory) {
      params.category = matched.backendCategory;
    }
    if (matched?.q && !params.q) {
      params.q = matched.q;
    }
  }

  if (selectedDates.length === 1 && selectedDates[0] === "range") {
    if (dateStart) params.start_date = dateStart;
    if (dateEnd) params.end_date = dateEnd;
  }

  if (selectedPrices.length === 1) {
    const p = selectedPrices[0];
    if (p === "free") {
      params.min_price = "0";
      params.max_price = "0";
    } else if (p === "under_500") {
      params.min_price = "0";
      params.max_price = "499.99";
    } else if (p === "500_2000") {
      params.min_price = "500";
      params.max_price = "2000";
    } else if (p === "over_2000") {
      params.min_price = "2000.01";
    }
  }

  if (selectedVenues.length === 1) {
    params.venue = selectedVenues[0];
  } else if (activeCity && activeCity !== "All Cities" && !params.q) {
    params.q = activeCity === "Delhi NCR" ? "Delhi" : activeCity;
  }

  return params;
}

export function filterAndSortEvents(
  events = [],
  {
    searchQuery = "",
    selectedCategories = [],
    selectedDates = [],
    dateStart = "",
    dateEnd = "",
    selectedPrices = [],
    selectedVenues = [],
    selectedFormats = [],
    activeCity = "",
  } = {},
  sortBy = "relevance"
) {
  const trimmedQ = searchQuery.trim().toLowerCase();

  const filtered = events.filter((evt) => {
    if (trimmedQ) {
      const hay = getSearchableText(evt).toLowerCase();
      if (!hay.includes(trimmedQ)) return false;
    }
    if (selectedCategories.length > 0 && !selectedCategories.some((key) => matchesCategoryKey(evt, key))) {
      return false;
    }
    if (
      selectedDates.length > 0 &&
      !selectedDates.some((key) => matchesDateOption(evt, key, { dateStart, dateEnd }))
    ) {
      return false;
    }
    if (selectedPrices.length > 0 && !selectedPrices.some((key) => matchesPriceBucket(evt, key))) {
      return false;
    }
    if (selectedFormats.length > 0 && !selectedFormats.some((key) => matchesFormatKey(evt, key))) {
      return false;
    }
    if (!matchesLocation(evt, selectedVenues, activeCity)) {
      return false;
    }
    return true;
  });

  const sorted = [...filtered];
  if (sortBy === "date_asc") {
    sorted.sort((a, b) => new Date(a.event_datetime) - new Date(b.event_datetime));
  } else if (sortBy === "price_asc") {
    sorted.sort((a, b) => Number(a.ticket_price ?? 0) - Number(b.ticket_price ?? 0));
  } else if (sortBy === "price_desc") {
    sorted.sort((a, b) => Number(b.ticket_price ?? 0) - Number(a.ticket_price ?? 0));
  }
  return sorted;
}

export function formatCardDateRange(startIso, endIso) {
  if (!startIso) return "";
  const start = new Date(startIso);
  if (Number.isNaN(start.getTime())) return "";

  const startStr = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(start);

  if (!endIso) return startStr;
  const end = new Date(endIso);
  if (Number.isNaN(end.getTime()) || isSameCalendarDay(start, end)) return startStr;

  const endStr = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(end);
  return `${startStr} – ${endStr}`;
}
