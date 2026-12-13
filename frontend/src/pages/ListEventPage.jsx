import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { extractErrorMessage } from "../api/axiosClient";
import { eventsApi } from "../api/eventsApi";
import StatusBanner from "../components/StatusBanner";
import HomeFooter from "../components/homepage/HomeFooter";
import HomeHeader from "../components/homepage/HomeHeader";
import SeatingConfigBuilder, { validateSeatingSections } from "../components/seats/SeatingConfigBuilder";
import { useAuth } from "../context/AuthContext";
import {
  applyImageFallback,
  getCategoryTheme,
  resolveEventImageUrl,
  VENUE_DEFAULT_IMAGE,
} from "../utils/eventMedia";
import { formatINR, formatShortDate } from "../utils/formatters";
import { scrollToSection } from "../utils/scroll";

const CATEGORY_OPTIONS = [
  { key: "concert", label: "Concert", apiCategory: "concert", image: "/images/categories/concert.png" },
  { key: "standup", label: "Stand-up", apiCategory: "theatre", image: "/images/categories/theatre.png" },
  { key: "workshops", label: "Workshops", apiCategory: "conference", image: "/images/categories/conference.png" },
  { key: "festivals", label: "Festivals", apiCategory: "concert", image: "/images/categories/festivals.png" },
  { key: "sports", label: "Sports", apiCategory: "sports", image: "/images/categories/sports.png" },
  { key: "theatre", label: "Theatre", apiCategory: "theatre", image: "/images/categories/theatre.png" },
];

const STEPS = [
  { id: 1, label: "1. Basic Details", target: "step-1" },
  { id: 2, label: "2. Date & Venue", target: "step-2" },
  { id: 3, label: "3. Tickets & Pricing", target: "step-3" },
  { id: 4, label: "4. Organizer Details", target: "step-4" },
];

const CANCELLATION_POLICIES = [
  "Standard (Cancellable before event start)",
  "Flexible (Full refund up to 48 hours before event)",
  "Strict (Cancellable up to 7 days before event)",
];

const HOST_GUIDELINES = [
  "Use high-resolution 16:9 banner images",
  "Add full artist lineup to boost sales",
  "Specify exact venue location on map",
  "Review ticket pricing tiers before publishing",
];

const TRUST_STRIP_ITEMS = [
  { title: "Verified Tickets", venue: "JLN Stadium, Delhi" },
  { title: "24/7 Support", venue: "NSIC Grounds" },
  { title: "Secure Payments", venue: "DY Patil Stadium" },
  { title: "Exclusive Offers", venue: "Siri Fort Auditorium" },
];

export default function ListEventPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const draftKey = `onshow_host_draft_${user?.id || "guest"}`;

  const [activeStep, setActiveStep] = useState(1);
  const [title, setTitle] = useState("");
  const [eventCode, setEventCode] = useState("");
  const [categoryKey, setCategoryKey] = useState("concert");
  const [description, setDescription] = useState("");
  const [bannerImage, setBannerImage] = useState("");
  const [artists, setArtists] = useState([]);
  const [performerInput, setPerformerInput] = useState("");

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [startTime, setStartTime] = useState("18:00");
  const [endTime, setEndTime] = useState("22:00");
  const [venueType, setVenueType] = useState("physical");
  const [venueName, setVenueName] = useState("");
  const [fullAddress, setFullAddress] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [pinCode, setPinCode] = useState("");

  const [tiers, setTiers] = useState([{ name: "General Access", price: "", quantity: "" }]);
  const [seatingType, setSeatingType] = useState("general_admission");
  const [seatingSections, setSeatingSections] = useState([
    {
      name: "VIP Section",
      category: "vip",
      rowsText: "A, B",
      seats_per_row: "10",
      price: "2999",
    },
  ]);

  const [organizerName, setOrganizerName] = useState(() => user?.full_name || "");
  const [contactEmail, setContactEmail] = useState(() => user?.email || "");
  const [contactPhone, setContactPhone] = useState("");
  const [cancellationPolicy, setCancellationPolicy] = useState(CANCELLATION_POLICIES[0]);
  const [agreedTerms, setAgreedTerms] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [error, setError] = useState("");
  const [infoMessage, setInfoMessage] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCity, setSelectedCity] = useState("New Delhi");
  const [language, setLanguage] = useState("EN");

  useEffect(() => {
    const saved = localStorage.getItem(draftKey);
    if (!saved) return;
    try {
      const parsed = JSON.parse(saved);
      if (parsed.title) setTitle(parsed.title);
      if (parsed.eventCode) setEventCode(parsed.eventCode);
      if (parsed.categoryKey) setCategoryKey(parsed.categoryKey);
      if (parsed.description) setDescription(parsed.description);
      if (parsed.bannerImage) setBannerImage(parsed.bannerImage);
      if (Array.isArray(parsed.artists)) setArtists(parsed.artists);
      if (parsed.startDate) setStartDate(parsed.startDate);
      if (parsed.endDate) setEndDate(parsed.endDate);
      if (parsed.startTime) setStartTime(parsed.startTime);
      if (parsed.endTime) setEndTime(parsed.endTime);
      if (parsed.venueType) setVenueType(parsed.venueType);
      if (parsed.venueName) setVenueName(parsed.venueName);
      if (parsed.fullAddress) setFullAddress(parsed.fullAddress);
      if (parsed.city) setCity(parsed.city);
      if (parsed.stateName) setStateName(parsed.stateName);
      if (parsed.pinCode) setPinCode(parsed.pinCode);
      if (Array.isArray(parsed.tiers) && parsed.tiers.length > 0) setTiers(parsed.tiers);
      if (parsed.organizerName) setOrganizerName(parsed.organizerName);
      if (parsed.contactEmail) setContactEmail(parsed.contactEmail);
      if (parsed.contactPhone) setContactPhone(parsed.contactPhone);
      if (parsed.cancellationPolicy) setCancellationPolicy(parsed.cancellationPolicy);
    } catch {
      // Ignore malformed browser draft data.
    }
  }, [draftKey]);

  const selectedCategoryObj = useMemo(
    () => CATEGORY_OPTIONS.find((opt) => opt.key === categoryKey) || CATEGORY_OPTIONS[0],
    [categoryKey]
  );

  const previewBanner =
    resolveEventImageUrl(bannerImage, selectedCategoryObj.apiCategory) ||
    selectedCategoryObj.image;

  const startingPrice = useMemo(() => {
    const source = seatingType === "assigned" ? seatingSections : tiers;
    const numericPrices = source
      .map((item) => Number(item.price))
      .filter((num) => !Number.isNaN(num) && num >= 0);
    return numericPrices.length > 0 ? Math.min(...numericPrices) : 2999;
  }, [seatingType, seatingSections, tiers]);

  const previewDateText = useMemo(() => {
    if (!startDate) return "28 - 30 Dec 2026";
    const iso = `${startDate}T${startTime || "18:00"}:00`;
    return formatShortDate(iso);
  }, [startDate, startTime]);

  const handleAddPerformer = () => {
    const cleaned = performerInput.trim();
    if (!cleaned) return;
    if (!artists.some((item) => item.toLowerCase() === cleaned.toLowerCase())) {
      setArtists((prev) => [...prev, cleaned]);
    }
    setPerformerInput("");
  };

  const handleBannerFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError("Banner image file must be 5 MB or smaller.");
      e.target.value = "";
      return;
    }

    setUploadingBanner(true);
    setError("");
    try {
      const uploaded = await eventsApi.uploadBanner(file);
      if (uploaded?.url) {
        setBannerImage(uploaded.url);
        setInfoMessage("Banner image uploaded and ready to publish.");
      }
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to upload banner image."));
    } finally {
      setUploadingBanner(false);
      e.target.value = "";
    }
  };

  const handleTierChange = (index, field, value) => {
    setTiers((prev) => prev.map((tier, idx) => (idx === index ? { ...tier, [field]: value } : tier)));
  };

  const handleAddTier = () => {
    setTiers((prev) => [...prev, { name: "", price: "", quantity: "" }]);
  };

  const handleRemoveTier = (index) => {
    setTiers((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== index) : prev));
  };

  const applyDescriptionSnippet = (snippet) => {
    setDescription((prev) => (prev ? `${prev} ${snippet}` : snippet));
  };

  const handleSaveDraft = () => {
    setError("");
    localStorage.setItem(
      draftKey,
      JSON.stringify({
        title,
        eventCode,
        categoryKey,
        description,
        bannerImage,
        artists,
        startDate,
        endDate,
        startTime,
        endTime,
        venueType,
        venueName,
        fullAddress,
        city,
        stateName,
        pinCode,
        tiers,
        organizerName,
        contactEmail,
        contactPhone,
        cancellationPolicy,
      })
    );
    setInfoMessage("Draft saved locally in your browser.");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setInfoMessage("");

    const trimmedTitle = title.trim();
    const trimmedCode = eventCode.trim();
    const trimmedVenue = venueName.trim();

    if (!trimmedTitle) {
      setError("Event Title is required.");
      return;
    }
    if (!trimmedCode) {
      setError("Event Code is required.");
      return;
    }
    if (!startDate || !startTime) {
      setError("Start date and start time are required.");
      return;
    }
    if (!trimmedVenue) {
      setError("Venue Name is required.");
      return;
    }

    const startDateObj = new Date(`${startDate}T${startTime}`);
    if (Number.isNaN(startDateObj.getTime())) {
      setError("Please provide a valid start date and time.");
      return;
    }

    let endIso = null;
    if (endDate) {
      const effectiveEndTime = endTime || startTime || "22:00";
      const endDateObj = new Date(`${endDate}T${effectiveEndTime}`);
      if (Number.isNaN(endDateObj.getTime()) || endDateObj < startDateObj) {
        setError("End date and time cannot be earlier than start date and time.");
        return;
      }
      endIso = endDateObj.toISOString();
    }

    let parsedTiers = [];
    let totalQuantity = 0;
    let minPrice = 0;
    let validatedSections = null;

    if (seatingType === "assigned") {
      const checked = validateSeatingSections(seatingSections);
      if (checked.error) {
        setError(checked.error);
        return;
      }
      totalQuantity = checked.totalCapacity;
      minPrice = checked.lowestPrice;
      validatedSections = checked.serialized;
    } else {
      for (const tier of tiers) {
        const tName = tier.name.trim();
        const tPrice = Number(tier.price);
        const tQty = Number(tier.quantity);
        if (!tName) {
          setError("Every ticket tier must have a Ticket Type name.");
          return;
        }
        if (tier.price === "" || Number.isNaN(tPrice) || tPrice < 0) {
          setError("Ticket tier price must be 0 or greater.");
          return;
        }
        if (!Number.isInteger(tQty) || tQty < 1) {
          setError("Ticket tier quantity must be a whole number of at least 1 seat.");
          return;
        }
        parsedTiers.push({
          name: tName,
          price: tPrice.toFixed(2),
          quantity: tQty,
        });
      }
      totalQuantity = parsedTiers.reduce((acc, tier) => acc + tier.quantity, 0);
      minPrice = Math.min(...parsedTiers.map((tier) => Number(tier.price)));
    }

    if (!agreedTerms) {
      setError("Please agree to OnShow Host Terms & Conditions before publishing.");
      return;
    }

    const payload = {
      event_code: trimmedCode,
      name: trimmedTitle,
      venue: trimmedVenue,
      category: selectedCategoryObj.apiCategory,
      event_datetime: startDateObj.toISOString(),
      end_datetime: endIso,
      ticket_price: minPrice.toFixed(2),
      available_seats: totalQuantity,
      description: description.trim() || null,
      banner_image: bannerImage.trim() || selectedCategoryObj.image,
      artists: artists.length > 0 ? artists : null,
      venue_type: venueType,
      full_address: fullAddress.trim() || null,
      city: city.trim() || null,
      state: stateName.trim() || null,
      pin_code: pinCode.trim() || null,
      organizer_name: organizerName.trim() || null,
      contact_email: contactEmail.trim() || null,
      contact_phone: contactPhone.trim() || null,
      cancellation_policy: cancellationPolicy || null,
      ticket_tiers: seatingType === "assigned" ? null : parsedTiers,
      seating_type: seatingType,
      seating_sections: validatedSections,
    };

    setSubmitting(true);
    try {
      const created = await eventsApi.submitUserEvent(payload);
      localStorage.removeItem(draftKey);
      navigate("/hosted-events", {
        state: {
          createdMessage: `Event '${created.name}' (${created.event_code}) has been listed and is now live!`,
          createdEventId: created.id,
        },
      });
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to publish event."));
    } finally {
      setSubmitting(false);
    }
  };

  const headerProps = {
    searchQuery,
    onSearchChange: setSearchQuery,
    onSearchSubmit: (e) => {
      e.preventDefault();
      navigate("/", { state: { scrollTo: "explore-events" } });
    },
    selectedCity,
    onCityChange: (nextCity) => {
      setSelectedCity(nextCity);
      navigate("/", { state: { scrollTo: "explore-events" } });
    },
    language,
    onToggleLanguage: () => setLanguage((prev) => (prev === "EN" ? "HI" : "EN")),
    onExploreEvents: () => navigate("/", { state: { scrollTo: "explore-events" } }),
    onOpenCalendar: () => navigate("/", { state: { scrollTo: "calendar-section" } }),
    onFilterOffers: () => navigate("/", { state: { scrollTo: "explore-events" } }),
    onScrollCorporate: () => navigate("/", { state: { scrollTo: "why-onshow" } }),
    onScrollMobileApp: () => navigate("/", { state: { scrollTo: "mobile-app" } }),
  };

  const footerProps = {
    onSelectCategory: () => navigate("/", { state: { scrollTo: "explore-events" } }),
    onSelectCity: () => navigate("/", { state: { scrollTo: "explore-events" } }),
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#fafafc] text-slate-900">
      <HomeHeader {...headerProps} />

      <div className="mx-auto w-full max-w-6xl flex-1 px-4 pb-12 pt-5 sm:px-6">
        {/* Breadcrumb + My Hosted Events quick link */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5">
            <Link to="/" className="font-medium hover:text-violet-700">
              Home
            </Link>
            <span aria-hidden="true">&rsaquo;</span>
            <Link to="/hosted-events" className="font-medium hover:text-violet-700">
              Host Dashboard
            </Link>
            <span aria-hidden="true">&rsaquo;</span>
            <span className="font-semibold text-slate-800">Create New Event</span>
          </nav>

          <Link
            to="/hosted-events"
            className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-800 hover:bg-violet-100"
          >
            My Hosted Events
          </Link>
        </div>

        {/* Page Heading */}
        <div className="mt-4">
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Create &amp; List Your Event
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Fill in your event details to publish live on OnShow
          </p>
        </div>

        {/* 4-Step Chevron Bar */}
        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {STEPS.map((step) => {
            const isActive = activeStep === step.id;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => {
                  setActiveStep(step.id);
                  scrollToSection(step.target);
                }}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                  isActive
                    ? "border-violet-700 bg-gradient-to-r from-[#5b21b6] to-[#7c3aed] text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-600 hover:border-violet-300"
                }`}
              >
                {isActive && (
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white text-[10px] font-bold text-violet-700">
                    &#10003;
                  </span>
                )}
                <span>{step.label}</span>
              </button>
            );
          })}
        </div>

        {/* Banners */}
        <div className="mt-4 space-y-2">
          <StatusBanner type="error" message={error} onDismiss={() => setError("")} />
          <StatusBanner type="info" message={infoMessage} onDismiss={() => setInfoMessage("")} />
        </div>

        {/* Main 2-Column Layout */}
        <form onSubmit={handleSubmit} noValidate className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Left Form Column */}
          <div className="space-y-6 lg:col-span-8">
            {/* Step 1: Basic Details */}
            <section
              id="step-1"
              onFocus={() => setActiveStep(1)}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6"
            >
              <h2 className="text-base font-bold text-slate-900">Step 1: Basic Details</h2>

              <div className="mt-4 space-y-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label htmlFor="event-title" className="block text-xs font-semibold text-slate-700">
                      Event Title
                    </label>
                    <input
                      id="event-title"
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g., Sunburn Festival 2026 Goa"
                      required
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-violet-600 focus:outline-none sm:text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="event-code" className="block text-xs font-semibold text-slate-700">
                      Event Code
                    </label>
                    <input
                      id="event-code"
                      type="text"
                      value={eventCode}
                      onChange={(e) => setEventCode(e.target.value)}
                      placeholder="e.g., SUN-2026"
                      required
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900 focus:border-violet-600 focus:outline-none sm:text-sm"
                    />
                  </div>
                </div>

                {/* Event Category + Quick Pills */}
                <div>
                  <label htmlFor="event-category" className="block text-xs font-semibold text-slate-700">
                    Event Category
                  </label>
                  <select
                    id="event-category"
                    value={categoryKey}
                    onChange={(e) => setCategoryKey(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-violet-600 focus:outline-none sm:text-sm"
                  >
                    {CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {CATEGORY_OPTIONS.map((opt) => {
                      const active = categoryKey === opt.key;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => setCategoryKey(opt.key)}
                          className={`rounded-lg border px-3 py-1 text-xs font-medium transition ${
                            active
                              ? "border-violet-600 bg-violet-50 text-violet-700"
                              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Event Description */}
                <div>
                  <label htmlFor="event-description" className="block text-xs font-semibold text-slate-700">
                    Event Description
                  </label>
                  <div className="mt-1.5 overflow-hidden rounded-xl border border-slate-300 bg-white focus-within:border-violet-600">
                    <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600">
                      <button
                        type="button"
                        onClick={() => applyDescriptionSnippet("**Highlights:**")}
                        className="font-bold hover:text-violet-700"
                        aria-label="Bold formatting"
                      >
                        B
                      </button>
                      <button
                        type="button"
                        onClick={() => applyDescriptionSnippet("*Live experience*")}
                        className="italic hover:text-violet-700"
                        aria-label="Italic formatting"
                      >
                        I
                      </button>
                      <button
                        type="button"
                        onClick={() => applyDescriptionSnippet("Gates open 1 hour early.")}
                        className="underline hover:text-violet-700"
                        aria-label="Add timing note"
                      >
                        U
                      </button>
                      <button
                        type="button"
                        onClick={() => applyDescriptionSnippet("\n- Confirmed digital entry pass")}
                        className="hover:text-violet-700"
                        aria-label="Add bullet point"
                      >
                        &bull; List
                      </button>
                    </div>
                    <textarea
                      id="event-description"
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Describe your event, highlights, and experience..."
                      className="w-full px-3 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none sm:text-sm"
                    />
                  </div>
                </div>

                {/* Event Banner & Media */}
                <div>
                  <span className="block text-xs font-semibold text-slate-700">
                    Event Banner &amp; Media
                  </span>
                  <div className="relative mt-1.5 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/70 p-5 text-center">
                    <div className="mx-auto flex flex-col items-center">
                      <svg
                        viewBox="0 0 24 24"
                        className="h-6 w-6 text-slate-400"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        aria-hidden="true"
                      >
                        <path d="M12 16V4m0 0-4 4m4-4 4 4" strokeLinecap="round" strokeLinejoin="round" />
                        <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" strokeLinecap="round" />
                      </svg>
                      <p className="mt-2 text-xs font-bold text-slate-800">Upload Main Banner</p>
                      <p className="text-[11px] text-slate-500">16:9 ratio, min 1200x675px</p>

                      <label className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50">
                        <span>{uploadingBanner ? "Uploading..." : "+ Upload Image"}</span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploadingBanner}
                          onChange={handleBannerFileChange}
                          className="sr-only"
                        />
                      </label>

                      <input
                        type="url"
                        value={bannerImage}
                        onChange={(e) => setBannerImage(e.target.value)}
                        aria-label="Banner Image URL"
                        placeholder="Or paste an image URL (/images/... or https://...)"
                        className="mt-3 w-full max-w-sm rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-700 focus:border-violet-500 focus:outline-none"
                      />
                    </div>

                    <div className="mt-3 flex justify-center sm:absolute sm:right-3 sm:top-3 sm:mt-0">
                      <img
                        src={previewBanner}
                        alt="Selected event banner preview"
                        className="h-12 w-20 rounded-lg border border-slate-200 object-cover shadow-xs"
                        onError={(e) => applyImageFallback(e, selectedCategoryObj.apiCategory)}
                      />
                    </div>
                  </div>
                </div>

                {/* Artists & Performers */}
                <div>
                  <label htmlFor="add-performer" className="block text-xs font-semibold text-slate-700">
                    Artists &amp; Performers
                  </label>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5">
                    {artists.map((artist) => (
                      <span
                        key={artist}
                        className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-800"
                      >
                        <span>{artist}</span>
                        <button
                          type="button"
                          aria-label={`Remove ${artist}`}
                          onClick={() => setArtists((prev) => prev.filter((a) => a !== artist))}
                          className="text-slate-400 hover:text-slate-700"
                        >
                          &times;
                        </button>
                      </span>
                    ))}
                    <input
                      id="add-performer"
                      type="text"
                      value={performerInput}
                      onChange={(e) => setPerformerInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddPerformer();
                        }
                      }}
                      placeholder="+ Add Performer (e.g. Martin Garrix, Alan Walker)"
                      className="min-w-[180px] flex-1 bg-transparent py-1 text-xs text-slate-900 placeholder-slate-400 focus:outline-none"
                    />
                    {performerInput.trim() && (
                      <button
                        type="button"
                        onClick={handleAddPerformer}
                        className="rounded-md bg-violet-100 px-2 py-1 text-[11px] font-semibold text-violet-700"
                      >
                        Add
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* Step 2: Date & Venue */}
            <section
              id="step-2"
              onFocus={() => setActiveStep(2)}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6"
            >
              <h2 className="text-base font-bold text-slate-900">Step 2: Date &amp; Venue</h2>

              <div className="mt-4 space-y-4">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label htmlFor="start-date" className="block text-xs font-semibold text-slate-700">
                      Start Date
                    </label>
                    <input
                      id="start-date"
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      required
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="end-date" className="block text-xs font-semibold text-slate-700">
                      End Date
                    </label>
                    <input
                      id="end-date"
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="start-time" className="block text-xs font-semibold text-slate-700">
                      Start Time
                    </label>
                    <input
                      id="start-time"
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      required
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="end-time" className="block text-xs font-semibold text-slate-700">
                      End Time
                    </label>
                    <input
                      id="end-time"
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Venue Type */}
                <div>
                  <span className="block text-xs font-semibold text-slate-700">Venue Type</span>
                  <div className="mt-1.5 flex flex-wrap gap-2.5">
                    {[
                      { value: "physical", label: "Physical Venue" },
                      { value: "online", label: "Online / Virtual" },
                    ].map((vt) => {
                      const active = venueType === vt.value;
                      return (
                        <button
                          key={vt.value}
                          type="button"
                          onClick={() => setVenueType(vt.value)}
                          className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition ${
                            active
                              ? "border-violet-600 bg-violet-50 text-violet-700"
                              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          {vt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Venue Name */}
                <div>
                  <label htmlFor="venue-name" className="block text-xs font-semibold text-slate-700">
                    Venue Name
                  </label>
                  <input
                    id="venue-name"
                    type="text"
                    value={venueName}
                    onChange={(e) => setVenueName(e.target.value)}
                    placeholder="e.g., Vagator Beach, Goa"
                    required
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-violet-600 focus:outline-none sm:text-sm"
                  />
                </div>

                {/* Full Address, City, State, PIN */}
                <div className="grid gap-3 sm:grid-cols-12">
                  <div className="sm:col-span-5">
                    <label htmlFor="full-address" className="block text-xs font-semibold text-slate-700">
                      Full Address
                    </label>
                    <input
                      id="full-address"
                      type="text"
                      value={fullAddress}
                      onChange={(e) => setFullAddress(e.target.value)}
                      placeholder="Street, Locality, Landmark"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label htmlFor="event-city" className="block text-xs font-semibold text-slate-700">
                      City
                    </label>
                    <input
                      id="event-city"
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Goa"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="event-state" className="block text-xs font-semibold text-slate-700">
                      State
                    </label>
                    <input
                      id="event-state"
                      type="text"
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      placeholder="Goa"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="event-pin" className="block text-xs font-semibold text-slate-700">
                      PIN code
                    </label>
                    <input
                      id="event-pin"
                      type="text"
                      value={pinCode}
                      onChange={(e) => setPinCode(e.target.value)}
                      placeholder="403509"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Step 3: Tickets & Pricing */}
            <section
              id="step-3"
              onFocus={() => setActiveStep(3)}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6"
            >
              <h2 className="text-base font-bold text-slate-900">Step 3: Tickets &amp; Pricing</h2>

              <div className="mt-4">
                <SeatingConfigBuilder
                  seatingType={seatingType}
                  onSeatingTypeChange={setSeatingType}
                  sections={seatingSections}
                  onSectionsChange={setSeatingSections}
                />
              </div>

              {seatingType === "general_admission" && (
                <>
                  <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                        <tr>
                          <th className="px-3 py-2.5">Ticket Type</th>
                          <th className="px-3 py-2.5">Price (₹)</th>
                          <th className="px-3 py-2.5">Quantity</th>
                          <th className="px-3 py-2.5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {tiers.map((tier, idx) => (
                          <tr key={idx}>
                            <td className="px-3 py-2">
                              <input
                                type="text"
                                aria-label="Tier Name"
                                value={tier.name}
                                onChange={(e) => handleTierChange(idx, "name", e.target.value)}
                                placeholder="General Access"
                                className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="number"
                                aria-label="Tier Price"
                                min="0"
                                step="0.01"
                                value={tier.price}
                                onChange={(e) => handleTierChange(idx, "price", e.target.value)}
                                placeholder="2999"
                                className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="number"
                                aria-label="Tier Quantity"
                                min="1"
                                step="1"
                                value={tier.quantity}
                                onChange={(e) => handleTierChange(idx, "quantity", e.target.value)}
                                placeholder="100"
                                className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                              />
                            </td>
                            <td className="px-3 py-2 text-right">
                              <button
                                type="button"
                                onClick={() => handleRemoveTier(idx)}
                                disabled={tiers.length === 1}
                                aria-label="Remove tier"
                                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600 disabled:opacity-30"
                              >
                                &#128465;
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddTier}
                    className="mt-3 rounded-lg border border-violet-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-50"
                  >
                    + Add Ticket Category / Tier
                  </button>
                </>
              )}
            </section>

            {/* Step 4: Organizer Details & Terms */}
            <section
              id="step-4"
              onFocus={() => setActiveStep(4)}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6"
            >
              <h2 className="text-base font-bold text-slate-900">
                Step 4: Organizer Details &amp; Terms
              </h2>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="organizer-name" className="block text-xs font-semibold text-slate-700">
                    Organizer Name / Company
                  </label>
                  <input
                    id="organizer-name"
                    type="text"
                    value={organizerName}
                    onChange={(e) => setOrganizerName(e.target.value)}
                    placeholder="Organizer Name / Company"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="contact-email" className="block text-xs font-semibold text-slate-700">
                    Contact Email
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="contact@onshow.com"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="contact-phone" className="block text-xs font-semibold text-slate-700">
                    Contact Phone
                  </label>
                  <input
                    id="contact-phone"
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="cancellation-policy" className="block text-xs font-semibold text-slate-700">
                    Cancellation Policy
                  </label>
                  <select
                    id="cancellation-policy"
                    value={cancellationPolicy}
                    onChange={(e) => setCancellationPolicy(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                  >
                    {CANCELLATION_POLICIES.map((policy) => (
                      <option key={policy} value={policy}>
                        {policy}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={agreedTerms}
                  onChange={(e) => setAgreedTerms(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-violet-700"
                />
                <span>
                  I agree to OnShow{" "}
                  <span className="font-semibold text-violet-700">Host Terms &amp; Conditions</span>{" "}
                  and ticketing policies
                </span>
              </label>
            </section>

            {/* Form Submit Actions */}
            <div className="flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleSaveDraft}
                className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:text-sm"
              >
                Save as Draft
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#6d17ff] via-[#a832db] to-[#ff6136] px-6 py-2.5 text-xs font-bold text-white shadow-md transition hover:opacity-95 disabled:opacity-60 sm:text-sm"
              >
                <span>{submitting ? "Publishing..." : "Publish Event"}</span>
                <span aria-hidden="true">&rarr;</span>
              </button>
            </div>
          </div>

          {/* Right Preview Sidebar */}
          <aside className="space-y-5 lg:col-span-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs lg:sticky lg:top-24">
              <h2 className="text-sm font-bold text-slate-900">Live Event Page Preview</h2>

              <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-white p-3">
                <div className="relative h-36 overflow-hidden rounded-lg bg-gradient-to-br from-violet-900 to-fuchsia-800">
                  <img
                    src={previewBanner}
                    alt="Live event preview"
                    className="h-full w-full object-cover"
                    onError={(e) => applyImageFallback(e, selectedCategoryObj.apiCategory)}
                  />
                </div>

                <h3 className="mt-3 text-sm font-extrabold text-slate-900">
                  {title.trim() || "Sunburn Festival 2026"}
                </h3>

                <div className="mt-1.5 space-y-1 text-[11px] text-slate-500">
                  <p>{previewDateText}</p>
                  <p className="truncate">{venueName.trim() || "Vagator Beach, Goa"}</p>
                </div>

                <div className="mt-3">
                  <span className="inline-block rounded-md bg-orange-50 px-2.5 py-1 text-xs font-bold text-orange-600">
                    {formatINR(startingPrice)} onwards
                  </span>
                </div>

                <div className="mt-3 rounded-lg bg-gradient-to-r from-[#6d17ff] via-[#a832db] to-[#ff6136] py-2 text-center text-xs font-bold text-white">
                  Book Tickets
                </div>
              </div>

              {/* Host Guidelines & Tips */}
              <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                <h3 className="text-sm font-bold text-slate-900">Host Guidelines &amp; Tips</h3>
                <ul className="mt-3 space-y-2 text-xs text-slate-600">
                  {HOST_GUIDELINES.map((tip) => (
                    <li key={tip} className="flex items-start gap-2">
                      <span className="mt-0.5 font-bold text-emerald-600">&#10003;</span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </aside>
        </form>

        {/* Bottom Why ONSHOW Trust Strip matching reference */}
        <section className="mt-12 border-t border-slate-200 pt-7">
          <h2 className="mb-4 text-sm font-bold text-slate-900">Why ONSHOW</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {TRUST_STRIP_ITEMS.map((item) => (
              <div
                key={item.title}
                className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs"
              >
                <img
                  src={VENUE_DEFAULT_IMAGE}
                  alt={item.venue}
                  className="h-11 w-14 shrink-0 rounded-lg object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-slate-900">{item.title}</p>
                  <p className="truncate text-[11px] text-slate-500">{item.venue}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <HomeFooter {...footerProps} />
    </div>
  );
}
