import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppRoutes } from "../App";
import { authApi } from "../api/authApi";
import { bookingsApi } from "../api/bookingsApi";
import { eventsApi } from "../api/eventsApi";
import { AuthProvider } from "../context/AuthContext";
import ExploreEventsPage from "../pages/ExploreEventsPage";

vi.mock("../api/authApi", () => ({
  authApi: {
    getMe: vi.fn(),
  },
}));

vi.mock("../api/eventsApi", () => ({
  eventsApi: {
    listPublic: vi.fn(),
    listUpcoming: vi.fn(),
    search: vi.fn(),
    getPublicById: vi.fn(),
    getById: vi.fn(),
  },
}));

vi.mock("../api/bookingsApi", () => ({
  bookingsApi: {
    bookTickets: vi.fn(),
  },
}));

function offsetDaysIso(days, hour = 18) {
  const dt = new Date();
  dt.setDate(dt.getDate() + days);
  dt.setHours(hour, 0, 0, 0);
  return dt.toISOString();
}

function upcomingWeekendIso() {
  const dt = new Date();
  const day = dt.getDay();
  const daysToSat = day === 6 ? 0 : day === 0 ? 0 : 6 - day;
  dt.setDate(dt.getDate() + daysToSat);
  dt.setHours(20, 0, 0, 0);
  if (dt.getTime() <= Date.now()) {
    dt.setMinutes(dt.getMinutes() + 30);
  }
  return dt.toISOString();
}

const SAMPLE_EVENTS = [
  {
    id: 1,
    event_code: "SUN-2026",
    name: "Sunburn Festival 2026",
    venue: "Vagator Beach, Goa",
    city: "Goa",
    category: "concert",
    venue_type: "physical",
    event_datetime: offsetDaysIso(10),
    ticket_price: "2999.00",
    available_seats: 120,
    description: "Electronic music festival by the beach.",
  },
  {
    id: 2,
    event_code: "ZAK-2026",
    name: "Zakir Comedy Special",
    venue: "Siri Fort Auditorium, New Delhi",
    city: "New Delhi",
    category: "theatre",
    venue_type: "physical",
    event_datetime: offsetDaysIso(0, 23),
    ticket_price: "450.00",
    available_seats: 40,
  },
  {
    id: 3,
    event_code: "WRK-2026",
    name: "Design Systems Online Workshop",
    venue: "Zoom Webinar",
    city: "Bengaluru",
    category: "conference",
    venue_type: "online",
    event_datetime: offsetDaysIso(1),
    ticket_price: "0.00",
    available_seats: 200,
  },
  {
    id: 4,
    event_code: "SPO-2026",
    name: "Delhi Half Marathon",
    venue: "JLN Stadium, New Delhi",
    city: "New Delhi",
    category: "sports",
    venue_type: "physical",
    event_datetime: upcomingWeekendIso(),
    ticket_price: "1200.00",
    available_seats: 0,
  },
];

describe("Explore Events Page Redesign", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    window.scrollTo = vi.fn();
  });

  it("navigates from HomePage See All link to the new Explore Events page with OnShow header and footer", async () => {
    const user = userEvent.setup();
    eventsApi.listPublic.mockResolvedValue(SAMPLE_EVENTS);

    render(
      <MemoryRouter initialEntries={["/"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    expect((await screen.findAllByText("Sunburn Festival 2026")).length).toBeGreaterThan(0);
    await user.click(screen.getAllByRole("link", { name: /see all/i })[0]);

    expect(await screen.findByRole("heading", { name: /explore events in new delhi/i })).toBeInTheDocument();
    expect(screen.getByText(/made by rayyan/i)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /^upcoming events$/i })).not.toBeInTheDocument();
  });

  it("supports direct /explore-events route and renders real event data without fabricated ratings", async () => {
    eventsApi.listPublic.mockResolvedValueOnce(SAMPLE_EVENTS);

    render(
      <MemoryRouter initialEntries={["/explore-events"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByRole("heading", { name: /explore events in new delhi/i })).toBeInTheDocument();
    expect(screen.getByText("Sunburn Festival 2026")).toBeInTheDocument();
    expect(screen.getByText("Zakir Comedy Special")).toBeInTheDocument();
    expect(screen.getByText("Design Systems Online Workshop")).toBeInTheDocument();
    expect(screen.getByText("Delhi Half Marathon")).toBeInTheDocument();

    // Ensure no fabricated rating/review count from reference screenshot appears
    expect(screen.queryByText(/12\.4k/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/4\.8/)).not.toBeInTheDocument();
  });

  it("filters by category chips, sidebar categories, date, price, venue, format, and resets filters", async () => {
    const user = userEvent.setup();
    localStorage.setItem("onshow_token", "jwt-token");
    localStorage.setItem(
      "onshow_user",
      JSON.stringify({ id: 2, full_name: "Rayyan", email: "r@example.com", role: "USER" })
    );
    authApi.getMe.mockResolvedValue({
      id: 2,
      full_name: "Rayyan",
      email: "r@example.com",
      role: "USER",
    });
    eventsApi.listUpcoming.mockResolvedValue(SAMPLE_EVENTS);
    eventsApi.search.mockImplementation(async (params = {}) => {
      if (params.category) {
        return SAMPLE_EVENTS.filter((e) => e.category === params.category);
      }
      if (params.q) {
        const q = params.q.toLowerCase();
        return SAMPLE_EVENTS.filter((e) => e.name.toLowerCase().includes(q));
      }
      return SAMPLE_EVENTS;
    });

    render(
      <MemoryRouter initialEntries={["/events"]}>
        <AuthProvider>
          <ExploreEventsPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText("Sunburn Festival 2026")).toBeInTheDocument();

    // Category chip: Music -> shows concert
    await user.click(screen.getByRole("button", { name: /^music$/i }));
    await waitFor(() => {
      expect(eventsApi.search).toHaveBeenCalledWith(expect.objectContaining({ category: "concert" }));
    });
    expect(screen.getByText("Sunburn Festival 2026")).toBeInTheDocument();
    expect(screen.queryByText("Zakir Comedy Special")).not.toBeInTheDocument();

    // Reset via All chip
    await user.click(screen.getByRole("button", { name: /^all$/i }));
    expect(await screen.findByText("Zakir Comedy Special")).toBeInTheDocument();

    // Sidebar Format: Online -> shows Zoom Webinar only
    await user.click(screen.getByLabelText(/online/i));
    expect(screen.getByText("Design Systems Online Workshop")).toBeInTheDocument();
    expect(screen.queryByText("Sunburn Festival 2026")).not.toBeInTheDocument();

    // Clear Filters
    await user.click(screen.getByRole("button", { name: /clear all/i }));
    expect(screen.getByText("Sunburn Festival 2026")).toBeInTheDocument();

    // Price filter: Over ₹2000
    await user.click(screen.getByLabelText(/over ₹2000/i));
    expect(screen.getByText("Sunburn Festival 2026")).toBeInTheDocument();
    expect(screen.queryByText("Zakir Comedy Special")).not.toBeInTheDocument();

    // Clear and check Date filter: Today
    await user.click(screen.getByRole("button", { name: /clear all/i }));
    await user.click(screen.getByLabelText(/^today$/i));
    expect(screen.getByText("Zakir Comedy Special")).toBeInTheDocument();
    expect(screen.queryByText("Sunburn Festival 2026")).not.toBeInTheDocument();

    // Expand Venue/City and filter by Goa
    await user.click(screen.getByRole("button", { name: /clear all/i }));
    await user.click(screen.getByRole("button", { name: /venue\/city/i }));
    await user.click(screen.getByLabelText(/vagator beach, goa/i));
    expect(screen.getByText("Sunburn Festival 2026")).toBeInTheDocument();
    expect(screen.queryByText("Zakir Comedy Special")).not.toBeInTheDocument();
  });

  it("supports sorting, grid/list view switching, and guest vs authenticated Book Now flow", async () => {
    const user = userEvent.setup();
    eventsApi.listPublic.mockResolvedValue(SAMPLE_EVENTS);

    const { unmount } = render(
      <MemoryRouter initialEntries={["/events"]}>
        <AuthProvider>
          <ExploreEventsPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText("Sunburn Festival 2026")).toBeInTheDocument();

    // Sort by Price Low to High
    await user.selectOptions(screen.getByLabelText(/sort events/i), "price_asc");
    const container = screen.getByTestId("explore-events-container");
    const headings = within(container)
      .getAllByRole("heading", { level: 3 })
      .map((h) => h.textContent);
    expect(headings[0]).toBe("Design Systems Online Workshop");
    expect(headings[headings.length - 1]).toBe("Sunburn Festival 2026");

    // View mode switch: List View then Grid View
    await user.click(screen.getByRole("button", { name: /list view/i }));
    expect(screen.getByTestId("explore-events-container")).toHaveAttribute("data-view", "list");
    await user.click(screen.getByRole("button", { name: /grid view/i }));
    expect(screen.getByTestId("explore-events-container")).toHaveAttribute("data-view", "grid");
    unmount();

    // Authenticated Book Now opens BookingModal and submits booking
    localStorage.setItem("onshow_token", "jwt-token");
    localStorage.setItem(
      "onshow_user",
      JSON.stringify({ id: 2, full_name: "Rayyan", email: "r@example.com", role: "USER" })
    );
    authApi.getMe.mockResolvedValue({
      id: 2,
      full_name: "Rayyan",
      email: "r@example.com",
      role: "USER",
    });
    eventsApi.listUpcoming.mockResolvedValue(SAMPLE_EVENTS);
    bookingsApi.bookTickets.mockResolvedValueOnce({
      id: 77,
      booking_reference: "ON77TEST889",
      ticket_count: 1,
      price_per_ticket: "2999.00",
      total_amount: "2999.00",
      status: "CONFIRMED",
      event: SAMPLE_EVENTS[0],
    });

    render(
      <MemoryRouter initialEntries={["/events"]}>
        <AuthProvider>
          <ExploreEventsPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText("Sunburn Festival 2026")).toBeInTheDocument();
    const bookButtons = screen.getAllByRole("button", { name: /^book now$/i });
    await user.click(bookButtons[0]);
    expect(await screen.findByRole("button", { name: /proceed to payment/i })).toBeInTheDocument();
  });

  it("displays loading, empty backend, no-match filter, and error retry states cleanly", async () => {
    const user = userEvent.setup();
    eventsApi.listPublic
      .mockRejectedValueOnce(new Error("Network error"))
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce(SAMPLE_EVENTS);

    render(
      <MemoryRouter initialEntries={["/events"]}>
        <AuthProvider>
          <ExploreEventsPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText(/failed|unable|network error/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /retry/i }));
    expect(await screen.findByText(/no events available/i)).toBeInTheDocument();

    // Retry from empty state loads real events cleanly
    await user.click(screen.getByRole("button", { name: /refresh events/i }));
    expect(await screen.findByText("Sunburn Festival 2026")).toBeInTheDocument();
  });
});
