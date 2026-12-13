import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authApi } from "../api/authApi";
import { bookingsApi } from "../api/bookingsApi";
import { eventsApi } from "../api/eventsApi";
import { AuthProvider } from "../context/AuthContext";
import { AppRoutes } from "../App";
import HomePage from "../pages/HomePage";

vi.mock("../api/authApi", () => ({
  authApi: { getMe: vi.fn() },
}));

vi.mock("../api/eventsApi", () => ({
  eventsApi: {
    listPublic: vi.fn(),
    listUpcoming: vi.fn(),
    search: vi.fn(),
  },
}));

vi.mock("../api/bookingsApi", () => ({
  bookingsApi: {
    bookTickets: vi.fn(),
  },
}));

const future1 = new Date(Date.now() + 5 * 86400000).toISOString();
const future2 = new Date(Date.now() + 8 * 86400000).toISOString();
const future3 = new Date(Date.now() + 12 * 86400000).toISOString();

const SAMPLE_EVENTS = [
  {
    id: 1,
    event_code: "MUM-01",
    name: "Arijit Singh Live in Mumbai",
    venue: "DY Patil Stadium, Mumbai",
    category: "concert",
    event_datetime: future1,
    ticket_price: "1499.00",
    available_seats: 120,
  },
  {
    id: 2,
    event_code: "DEL-02",
    name: "Zakir Khan Live",
    venue: "Siri Fort Auditorium, New Delhi",
    category: "theatre",
    event_datetime: future2,
    ticket_price: "799.00",
    available_seats: 0,
  },
  {
    id: 3,
    event_code: "GOA-03",
    name: "Sunburn Festival 2026 Goa",
    venue: "Vagator Grounds, Goa",
    category: "concert",
    event_datetime: future3,
    ticket_price: "2999.00",
    available_seats: 85,
  },
];

describe("OnShow Homepage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    window.scrollTo = vi.fn();
  });

  it("renders all reference sections in order and displays real backend events and footer credit", async () => {
    eventsApi.listPublic.mockResolvedValueOnce(SAMPLE_EVENTS);

    render(
      <MemoryRouter initialEntries={["/"]}>
        <AuthProvider>
          <HomePage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByPlaceholderText(/search events, artists, venues, cities/i)).toBeInTheDocument();
    expect(screen.getByText(/events that bring india together/i)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /live the moments/i })).toBeInTheDocument();

    expect(await screen.findAllByText("Arijit Singh Live in Mumbai")).not.toHaveLength(0);
    expect(screen.getByRole("heading", { name: /trending in india/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /india event calendar/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /events near you/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /explore by categories/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /top cities/i, level: 2 })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /upcoming concerts & festivals/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /stand-up comedy & theatre/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /get the onshow mobile app/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /why onshow/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /browse events by venue/i })).toBeInTheDocument();

    expect(screen.getByText(/made by rayyan/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /rayyanjuraidkhan@gmail\.com/i })).toHaveAttribute(
      "href",
      "mailto:rayyanjuraidkhan@gmail.com"
    );

    const soldOutButtons = screen.getAllByRole("button", { name: /sold out/i });
    expect(soldOutButtons[0]).toBeDisabled();
  });

  it("supports search, category click, city selection, calendar filtering, and guest Book Now redirect", async () => {
    const user = userEvent.setup();
    eventsApi.listPublic
      .mockResolvedValueOnce(SAMPLE_EVENTS)
      .mockResolvedValueOnce([SAMPLE_EVENTS[0]])
      .mockResolvedValueOnce([SAMPLE_EVENTS[2]]);

    render(
      <MemoryRouter initialEntries={["/"]}>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<div>Login Page</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findAllByText("Arijit Singh Live in Mumbai")).not.toHaveLength(0);

    const searchInput = screen.getByPlaceholderText(/search events, artists, venues, cities/i);
    await user.type(searchInput, "Arijit{enter}");

    await waitFor(() => {
      expect(eventsApi.listPublic).toHaveBeenCalledWith(expect.objectContaining({ q: "Arijit" }));
    });

    await user.click(screen.getAllByRole("button", { name: /^concerts$/i })[0]);
    await waitFor(() => {
      expect(eventsApi.listPublic).toHaveBeenCalledWith(
        expect.objectContaining({ category: "concert" })
      );
    });

    await user.click(screen.getByRole("button", { name: /view calendar/i }));
    expect(screen.getByLabelText(/calendar start date/i)).toBeInTheDocument();

    const bookButtons = screen.getAllByRole("button", { name: /book now/i });
    await user.click(bookButtons[0]);
    expect(await screen.findByText("Login Page")).toBeInTheDocument();
  });

  function PaymentLocationSpy() {
    const loc = useLocation();
    return <div>Payment Route: {loc.pathname + loc.search}</div>;
  }

  it("allows authenticated user on homepage to open BookingModal and proceed to payment", async () => {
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

    render(
      <MemoryRouter initialEntries={["/"]}>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/payment" element={<PaymentLocationSpy />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    const bookButtons = await screen.findAllByRole("button", { name: /book now/i });
    await user.click(bookButtons[0]);

    const qtyInput = await screen.findByLabelText(/number of tickets/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, "2");
    await user.click(screen.getByRole("button", { name: /proceed to payment/i }));

    expect(await screen.findByText("Payment Route: /payment?eventId=1&tickets=2")).toBeInTheDocument();
  });

  it("renders valid local image assets for hero, events, categories, cities, and venues", async () => {
    eventsApi.listPublic.mockResolvedValueOnce(SAMPLE_EVENTS);

    render(
      <MemoryRouter initialEntries={["/"]}>
        <AuthProvider>
          <HomePage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findAllByText("Arijit Singh Live in Mumbai")).not.toHaveLength(0);

    const images = screen.getAllByRole("img");
    expect(images.length).toBeGreaterThan(5);
    expect(screen.getByAltText(/live concert stage atmosphere/i)).toHaveAttribute(
      "src",
      "/images/hero/live-moments.png"
    );
    for (const img of images) {
      expect(img.getAttribute("src")).toMatch(/^\/images\/.+\.png$/);
    }
  });

  it("smooth-scrolls to homepage sections for every navbar item and from other pages", async () => {
    const user = userEvent.setup();
    const scrollToSpy = vi.fn();
    window.scrollTo = scrollToSpy;
    eventsApi.listPublic.mockResolvedValue(SAMPLE_EVENTS);

    render(
      <MemoryRouter initialEntries={["/"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findAllByText("Arijit Singh Live in Mumbai")).not.toHaveLength(0);

    await user.click(screen.getByRole("button", { name: /^explore events$/i }));
    expect(document.getElementById("explore-events")).toBeInTheDocument();
    expect(scrollToSpy).toHaveBeenCalled();

    scrollToSpy.mockClear();
    await user.click(screen.getByRole("button", { name: /^calendar$/i }));
    expect(screen.getByLabelText(/calendar start date/i)).toBeInTheDocument();
    expect(scrollToSpy).toHaveBeenCalled();

    scrollToSpy.mockClear();
    await user.click(screen.getByRole("button", { name: /^offers$/i }));
    await waitFor(() => {
      expect(eventsApi.listPublic).toHaveBeenCalledWith(expect.objectContaining({ max_price: "999" }));
    });
    expect(scrollToSpy).toHaveBeenCalled();

    scrollToSpy.mockClear();
    await user.click(screen.getByRole("button", { name: /^corporate$/i }));
    expect(scrollToSpy).toHaveBeenCalled();

    scrollToSpy.mockClear();
    await user.click(screen.getByRole("button", { name: /download mobile app/i }));
    expect(scrollToSpy).toHaveBeenCalled();

    // Cross-page navigation from /events via OnShow header
    scrollToSpy.mockClear();
    await user.click(screen.getAllByRole("link", { name: /see all/i })[0]);
    expect(await screen.findByRole("heading", { name: /explore events in new delhi/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^calendar$/i }));
    expect(await screen.findByRole("heading", { name: /live the moments/i })).toBeInTheDocument();
    await waitFor(() => {
      expect(scrollToSpy).toHaveBeenCalled();
    });
  });

  it("displays all distinct venues from PostgreSQL without caps or fake fallback venues", async () => {
    const user = userEvent.setup();
    window.scrollTo = vi.fn();

    // Case 1: 1 distinct venue in DB -> only 1 venue displayed (no fake JLN/NSIC fallback)
    eventsApi.listPublic.mockResolvedValueOnce([SAMPLE_EVENTS[0]]);
    const { unmount } = render(
      <MemoryRouter initialEntries={["/"]}>
        <AuthProvider>
          <HomePage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByRole("button", { name: /dy patil stadium, mumbai/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /nsic grounds/i })).not.toBeInTheDocument();
    unmount();

    // Case 2: 5 distinct venues in DB -> all 5 displayed (no 4-item cap)
    const fiveVenues = [
      { ...SAMPLE_EVENTS[0], id: 11, venue: "Venue Alpha, Delhi" },
      { ...SAMPLE_EVENTS[0], id: 12, venue: "Venue Beta, Mumbai" },
      { ...SAMPLE_EVENTS[0], id: 13, venue: "Venue Gamma, Bengaluru" },
      { ...SAMPLE_EVENTS[0], id: 14, venue: "Venue Delta, Pune" },
      { ...SAMPLE_EVENTS[0], id: 15, venue: "Venue Epsilon, Goa" },
    ];
    eventsApi.listPublic.mockResolvedValueOnce(fiveVenues).mockResolvedValueOnce([fiveVenues[4]]);

    render(
      <MemoryRouter initialEntries={["/"]}>
        <AuthProvider>
          <HomePage />
        </AuthProvider>
      </MemoryRouter>
    );

    for (const v of fiveVenues) {
      expect(await screen.findByRole("button", { name: new RegExp(v.venue, "i") })).toBeInTheDocument();
    }

    await user.click(screen.getByRole("button", { name: /venue epsilon, goa/i }));
    await waitFor(() => {
      expect(eventsApi.listPublic).toHaveBeenCalledWith(
        expect.objectContaining({ venue: "Venue Epsilon, Goa" })
      );
    });
  });

  it("keeps homepage at the top on normal load/refresh and clears scrollTo state after cross-page navigation", async () => {
    const scrollToSpy = vi.fn();
    window.scrollTo = scrollToSpy;
    Object.defineProperty(window.history, "scrollRestoration", {
      value: "auto",
      writable: true,
      configurable: true,
    });
    eventsApi.listPublic.mockResolvedValue(SAMPLE_EVENTS);

    // Normal load -> stays at top (0, 0)
    const { unmount } = render(
      <MemoryRouter initialEntries={["/"]}>
        <AuthProvider>
          <HomePage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findAllByText("Arijit Singh Live in Mumbai")).not.toHaveLength(0);
    expect(scrollToSpy).toHaveBeenCalledWith(0, 0);
    expect(window.history.scrollRestoration).toBe("manual");
    unmount();

    // Cross-page navigation with state.scrollTo -> scrolls once, then clears state without jumping back to top
    scrollToSpy.mockClear();
    render(
      <MemoryRouter initialEntries={[{ pathname: "/", state: { scrollTo: "calendar-section" } }]}>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<HomePage />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByLabelText(/calendar start date/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(scrollToSpy).toHaveBeenCalledWith(
        expect.objectContaining({ behavior: "smooth" })
      );
    });
    expect(scrollToSpy).not.toHaveBeenCalledWith(0, 0);
  });

  it("filters Trending in India and Events Near You accurately using event.city when a city is clicked", async () => {
    const user = userEvent.setup();
    const cityEvents = [
      {
        id: 21,
        event_code: "MUM-99",
        name: "Startup Connect",
        venue: "Jio World Convention Centre",
        city: "Mumbai",
        category: "conference",
        event_datetime: future1,
        ticket_price: "999.00",
        available_seats: 100,
      },
      {
        id: 22,
        event_code: "GOA-99",
        name: "Neon Beats EDM",
        venue: "Vagator Festival Arena",
        city: "Goa",
        category: "concert",
        event_datetime: future2,
        ticket_price: "2499.00",
        available_seats: 200,
      },
    ];
    eventsApi.listPublic
      .mockResolvedValueOnce(cityEvents)
      .mockResolvedValueOnce([cityEvents[1]]);

    render(
      <MemoryRouter initialEntries={["/"]}>
        <AuthProvider>
          <HomePage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findAllByText("Startup Connect")).not.toHaveLength(0);

    await user.click(screen.getByRole("button", { name: /^goa$/i }));

    await waitFor(() => {
      expect(eventsApi.listPublic).toHaveBeenCalledWith(expect.objectContaining({ city: "Goa" }));
    });
    const nearYouHeading = screen.getByRole("heading", { name: /events near you \(goa\)/i });
    const nearYouSection = nearYouHeading.closest("section");
    const trendingSection = document.getElementById("explore-events");
    expect(within(trendingSection).getByText("Neon Beats EDM")).toBeInTheDocument();
    expect(within(trendingSection).queryByText("Startup Connect")).not.toBeInTheDocument();
    expect(within(nearYouSection).getByText("Neon Beats EDM")).toBeInTheDocument();
    expect(within(nearYouSection).queryByText("Startup Connect")).not.toBeInTheDocument();
  });
});
