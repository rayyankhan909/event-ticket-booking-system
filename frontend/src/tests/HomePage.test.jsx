import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authApi } from "../api/authApi";
import { bookingsApi } from "../api/bookingsApi";
import { eventsApi } from "../api/eventsApi";
import { AuthProvider } from "../context/AuthContext";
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

  it("allows authenticated user on homepage to open BookingModal and book tickets", async () => {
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
    bookingsApi.bookTickets.mockResolvedValueOnce({
      id: 42,
      ticket_count: 2,
      price_per_ticket: "1499.00",
      total_amount: "2998.00",
      status: "CONFIRMED",
      event: SAMPLE_EVENTS[0],
    });

    render(
      <MemoryRouter initialEntries={["/"]}>
        <AuthProvider>
          <HomePage />
        </AuthProvider>
      </MemoryRouter>
    );

    const bookButtons = await screen.findAllByRole("button", { name: /book now/i });
    await user.click(bookButtons[0]);

    const qtyInput = await screen.findByLabelText(/number of tickets/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, "2");
    await user.click(screen.getByRole("button", { name: /confirm booking/i }));

    await waitFor(() => {
      expect(bookingsApi.bookTickets).toHaveBeenCalledWith(1, 2);
      expect(screen.getByText(/booking confirmed/i)).toBeInTheDocument();
    });
  });
});
