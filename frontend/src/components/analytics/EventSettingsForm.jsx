import { useEffect, useState } from "react";
import { extractErrorMessage } from "../../api/axiosClient";
import { eventsApi } from "../../api/eventsApi";
import { applyImageFallback, resolveEventImageUrl } from "../../utils/eventMedia";
import StatusBanner from "../StatusBanner";
import SeatingConfigBuilder, { validateSeatingSections } from "../seats/SeatingConfigBuilder";

function toDatePart(isoString) {
  if (!isoString) return "";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "";
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function toTimePart(isoString) {
  if (!isoString) return "";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "";
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(11, 16);
}

export default function EventSettingsForm({ event, onSaved, onCancel }) {
  const [name, setName] = useState("");
  const [eventCode, setEventCode] = useState("");
  const [category, setCategory] = useState("concert");
  const [description, setDescription] = useState("");
  const [bannerImage, setBannerImage] = useState("");
  const [startDate, setStartDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endDate, setEndDate] = useState("");
  const [endTime, setEndTime] = useState("");
  const [venueType, setVenueType] = useState("physical");
  const [venue, setVenue] = useState("");
  const [fullAddress, setFullAddress] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [pinCode, setPinCode] = useState("");
  const [ticketPrice, setTicketPrice] = useState("");
  const [availableSeats, setAvailableSeats] = useState("");
  const [artistsText, setArtistsText] = useState("");
  const [organizerName, setOrganizerName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [cancellationPolicy, setCancellationPolicy] = useState("");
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

  const [saving, setSaving] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!event) return;
    setName(event.name || "");
    setEventCode(event.event_code || "");
    setCategory(event.category || "concert");
    setDescription(event.description || "");
    setBannerImage(event.banner_image || "");
    setStartDate(toDatePart(event.event_datetime));
    setStartTime(toTimePart(event.event_datetime) || "18:00");
    setEndDate(toDatePart(event.end_datetime));
    setEndTime(toTimePart(event.end_datetime));
    setVenueType(event.venue_type || "physical");
    setVenue(event.venue || "");
    setFullAddress(event.full_address || "");
    setCity(event.city || "");
    setStateName(event.state || "");
    setPinCode(event.pin_code || "");
    setTicketPrice(String(event.ticket_price ?? ""));
    setAvailableSeats(String(event.available_seats ?? ""));
    setArtistsText(Array.isArray(event.artists) ? event.artists.join(", ") : "");
    setOrganizerName(event.organizer_name || "");
    setContactEmail(event.contact_email || "");
    setContactPhone(event.contact_phone || "");
    setCancellationPolicy(event.cancellation_policy || "");
    setSeatingType(event.seating_type || "general_admission");
    if (Array.isArray(event.seating_sections) && event.seating_sections.length > 0) {
      setSeatingSections(
        event.seating_sections.map((sec) => ({
          name: sec.name,
          category: sec.category || "standard",
          rowsText: Array.isArray(sec.rows) ? sec.rows.join(", ") : "",
          seats_per_row: String(sec.seats_per_row ?? ""),
          price: String(sec.price ?? ""),
        }))
      );
    }
  }, [event]);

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
      }
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to upload banner image."));
    } finally {
      setUploadingBanner(false);
      e.target.value = "";
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const trimmedTitle = name.trim();
    const trimmedCode = eventCode.trim();
    const trimmedVenue = venue.trim();
    const parsedPrice = Number(ticketPrice);
    const parsedSeats = Number(availableSeats);

    if (!trimmedTitle) {
      setError("Event Title is required.");
      return;
    }
    if (!trimmedCode) {
      setError("Event Code is required.");
      return;
    }
    if (!trimmedVenue) {
      setError("Venue is required.");
      return;
    }
    if (!startDate || !startTime) {
      setError("Start date and start time are required.");
      return;
    }
    const startObj = new Date(`${startDate}T${startTime}`);
    if (Number.isNaN(startObj.getTime())) {
      setError("Please provide a valid start date and time.");
      return;
    }
    let endIso = null;
    if (endDate) {
      const endObj = new Date(`${endDate}T${endTime || startTime}`);
      if (Number.isNaN(endObj.getTime()) || endObj < startObj) {
        setError("End date and time cannot be earlier than start date and time.");
        return;
      }
      endIso = endObj.toISOString();
    }
    if (ticketPrice === "" || Number.isNaN(parsedPrice) || parsedPrice < 0) {
      setError("Ticket price must be 0 or greater.");
      return;
    }
    if (!Number.isInteger(parsedSeats) || parsedSeats < 0) {
      setError("Available seats must be a whole number of 0 or more.");
      return;
    }

    let finalPrice = parsedPrice.toFixed(2);
    let finalSeats = parsedSeats;
    let validatedSections = null;

    if (seatingType === "assigned") {
      const checked = validateSeatingSections(seatingSections);
      if (checked.error) {
        setError(checked.error);
        return;
      }
      finalPrice = checked.lowestPrice.toFixed(2);
      finalSeats = checked.totalCapacity;
      validatedSections = checked.serialized;
    }

    const artists = artistsText
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    const payload = {
      event_code: trimmedCode,
      name: trimmedTitle,
      venue: trimmedVenue,
      category,
      event_datetime: startObj.toISOString(),
      end_datetime: endIso,
      ticket_price: finalPrice,
      available_seats: finalSeats,
      description: description.trim() || null,
      banner_image: bannerImage.trim() || null,
      artists: artists.length > 0 ? artists : [],
      venue_type: venueType,
      full_address: fullAddress.trim() || null,
      city: city.trim() || null,
      state: stateName.trim() || null,
      pin_code: pinCode.trim() || null,
      organizer_name: organizerName.trim() || null,
      contact_email: contactEmail.trim() || null,
      contact_phone: contactPhone.trim() || null,
      cancellation_policy: cancellationPolicy.trim() || null,
      ticket_tiers: null,
      seating_type: seatingType,
      seating_sections: validatedSections,
    };

    setSaving(true);
    try {
      await eventsApi.updateHosted(String(event.id), payload);
      await onSaved("Event settings updated successfully.");
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to update event settings."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">Event Settings &amp; Edit</h2>
          <p className="text-xs text-slate-500">
            Update details for event #{event.id}. Changes save directly to PostgreSQL without duplicating the event.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
        >
          Back to Dashboard
        </button>
      </div>

      <div className="mb-4">
        <StatusBanner type="error" message={error} onDismiss={() => setError("")} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="edit-event-title" className="block text-xs font-semibold text-slate-700">
            Event Title
          </label>
          <input
            id="edit-event-title"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="edit-event-code" className="block text-xs font-semibold text-slate-700">
            Event Code
          </label>
          <input
            id="edit-event-code"
            type="text"
            value={eventCode}
            onChange={(e) => setEventCode(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="edit-event-category" className="block text-xs font-semibold text-slate-700">
            Category
          </label>
          <select
            id="edit-event-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
          >
            <option value="concert">Concert</option>
            <option value="conference">Conference</option>
            <option value="sports">Sports</option>
            <option value="theatre">Theatre</option>
          </select>
        </div>

        <div>
          <label htmlFor="edit-venue-type" className="block text-xs font-semibold text-slate-700">
            Venue Type
          </label>
          <select
            id="edit-venue-type"
            value={venueType}
            onChange={(e) => setVenueType(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
          >
            <option value="physical">Physical Venue</option>
            <option value="online">Online / Virtual</option>
          </select>
        </div>

        <div>
          <label htmlFor="edit-event-venue" className="block text-xs font-semibold text-slate-700">
            Venue Name
          </label>
          <input
            id="edit-event-venue"
            type="text"
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="edit-banner-image" className="block text-xs font-semibold text-slate-700">
            Banner Image URL
          </label>
          <div className="mt-1 flex items-center gap-2">
            <input
              id="edit-banner-image"
              type="text"
              value={bannerImage}
              onChange={(e) => setBannerImage(e.target.value)}
              placeholder="/images/categories/concert.png"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
            />
            <label className="shrink-0 cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <span>{uploadingBanner ? "Uploading..." : "+ Upload Image"}</span>
              <input
                type="file"
                accept="image/*"
                disabled={uploadingBanner}
                onChange={handleBannerFileChange}
                className="sr-only"
              />
            </label>
          </div>
          {bannerImage && (
            <img
              src={resolveEventImageUrl(bannerImage, category)}
              alt="Event banner preview"
              className="mt-2 h-16 w-28 rounded-lg border border-slate-200 object-cover"
              onError={(e) => applyImageFallback(e, category)}
            />
          )}
        </div>

        <div>
          <label htmlFor="edit-start-date" className="block text-xs font-semibold text-slate-700">
            Start Date
          </label>
          <input
            id="edit-start-date"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="edit-start-time" className="block text-xs font-semibold text-slate-700">
            Start Time
          </label>
          <input
            id="edit-start-time"
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="edit-end-date" className="block text-xs font-semibold text-slate-700">
            End Date
          </label>
          <input
            id="edit-end-date"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="edit-end-time" className="block text-xs font-semibold text-slate-700">
            End Time
          </label>
          <input
            id="edit-end-time"
            type="time"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="edit-ticket-price" className="block text-xs font-semibold text-slate-700">
            Ticket Price (₹)
          </label>
          <input
            id="edit-ticket-price"
            type="number"
            min="0"
            step="0.01"
            value={ticketPrice}
            onChange={(e) => setTicketPrice(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="edit-available-seats" className="block text-xs font-semibold text-slate-700">
            Available Seats
          </label>
          <input
            id="edit-available-seats"
            type="number"
            min="0"
            step="1"
            value={availableSeats}
            onChange={(e) => setAvailableSeats(e.target.value)}
            disabled={seatingType === "assigned"}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-violet-600 focus:outline-none disabled:bg-slate-100"
          />
        </div>

        <div className="rounded-xl border border-slate-200 p-4 sm:col-span-2">
          <SeatingConfigBuilder
            seatingType={seatingType}
            onSeatingTypeChange={setSeatingType}
            sections={seatingSections}
            onSectionsChange={setSeatingSections}
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="edit-description" className="block text-xs font-semibold text-slate-700">
            Event Description
          </label>
          <textarea
            id="edit-description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="edit-artists" className="block text-xs font-semibold text-slate-700">
            Artists &amp; Performers (comma separated)
          </label>
          <input
            id="edit-artists"
            type="text"
            value={artistsText}
            onChange={(e) => setArtistsText(e.target.value)}
            placeholder="Martin Garrix, Alan Walker"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="edit-city" className="block text-xs font-semibold text-slate-700">
            City
          </label>
          <input
            id="edit-city"
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="edit-organizer-name" className="block text-xs font-semibold text-slate-700">
            Organizer Name / Company
          </label>
          <input
            id="edit-organizer-name"
            type="text"
            value={organizerName}
            onChange={(e) => setOrganizerName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
          />
        </div>
      </div>

      <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-gradient-to-r from-[#6d17ff] via-[#a832db] to-[#ff6136] px-5 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-60"
        >
          {saving ? "Saving..." : "Save Changes"}
        </button>
      </div>
    </form>
  );
}
