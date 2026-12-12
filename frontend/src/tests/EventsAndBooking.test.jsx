import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authApi } from "../api/authApi";
import { bookingsApi } from "../api/bookingsApi";
import { eventsApi } from "../api/eventsApi";
import { AuthProvider } from "../context/AuthContext";
import EventsPage from "../pages/EventsPage";

vi.mock("../api/authApi", () => ({
  authApi: {
    getMe: vi.fn(),
  },
}));

vi.mock("../api/eventsApi", () => ({
  eventsApi: {
    listUpcoming: vi.fn(),
    search: vi.fn(),
  },
}));

vi.mock("../api/bookingsApi", () => ({
  bookingsApi: {
    bookTickets: vi.fn(),
  },
}));

const futureDate = new Date(Date.now() + 5 * 86400000).toISOString();
const pastDate = new Date(Date.now() - 2 * 86400000).toISOString();

describe("EventsPage and Booking Flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem("onshow_token", "jwt-token");
    localStorage.setItem(
      "onshow_user",
      JSON.stringify({ id: 2, full_name: "Customer", email: "cust@example.com", role: "USER" })
    );
    authApi.getMe.mockResolvedValue({
      id: 2,
      full_name: "Customer",
      email: "cust@example.com",
      role: "USER",
    });
  });

  it("shows loading state, renders upcoming events, disables sold-out/past Book buttons, and books tickets", async () => {
    const user = userEvent.setup();
    eventsApi.listUpcoming.mockResolvedValueOnce([
      {
        id: 1,
        event_code: "CONC-1",
        name: "Indie Rock Night",
        venue: "Main Arena",
        category: "concert",
        event_datetime: futureDate,
        ticket_price: "50.00",
        available_seats: 10,
      },
      {
        id: 2,
        event_code: "SOLD-2",
        name: "Sold Out Opera",
        venue: "Royal Hall",
        category: "theatre",
        event_datetime: futureDate,
        ticket_price: "80.00",
        available_seats: 0,
      },
      {
        id: 3,
        event_code: "PAST-3",
        name: "Started Match",
        venue: "Stadium",
        category: "sports",
        event_datetime: pastDate,
        ticket_price: "40.00",
        available_seats: 15,
      },
    ]);

    render(
      <MemoryRouter>
        <AuthProvider>
          <EventsPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(/loading events/i)).toBeInTheDocument();

    expect(await screen.findByText("Indie Rock Night")).toBeInTheDocument();
    expect(screen.getByText("Sold Out Opera")).toBeInTheDocument();
    expect(screen.getByText("Started Match")).toBeInTheDocument();

    const bookButtons = screen.getAllByRole("button", { name: /book|sold out|event started/i });
    expect(bookButtons[0]).toBeEnabled();
    expect(bookButtons[1]).toBeDisabled();
    expect(bookButtons[2]).toBeDisabled();

    bookingsApi.bookTickets.mockResolvedValueOnce({
      id: 99,
      ticket_count: 2,
      price_per_ticket: "50.00",
      total_amount: "100.00",
      status: "CONFIRMED",
      event: { name: "Indie Rock Night" },
    });
    eventsApi.listUpcoming.mockResolvedValueOnce([
      {
        id: 1,
        event_code: "CONC-1",
        name: "Indie Rock Night",
        venue: "Main Arena",
        category: "concert",
        event_datetime: futureDate,
        ticket_price: "50.00",
        available_seats: 8,
      },
    ]);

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

  it("calls search API when filtering events", async () => {
    const user = userEvent.setup();
    eventsApi.listUpcoming.mockResolvedValueOnce([]);
    eventsApi.search.mockResolvedValueOnce([
      {
        id: 5,
        event_code: "TECH-5",
        name: "React Conf",
        venue: "Tech Hub",
        category: "conference",
        event_datetime: futureDate,
        ticket_price: "95.00",
        available_seats: 30,
      },
    ]);

    render(
      <MemoryRouter>
        <AuthProvider>
          <EventsPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText(/no upcoming events found/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/search by name/i), "React");
    await user.selectOptions(screen.getByLabelText(/category/i), "conference");
    await user.click(screen.getByRole("button", { name: /search events/i }));

    await waitFor(() => {
      expect(eventsApi.search).toHaveBeenCalledWith(
        expect.objectContaining({ name: "React", category: "conference" })
      );
      expect(screen.getByText("React Conf")).toBeInTheDocument();
    });
  });
});
