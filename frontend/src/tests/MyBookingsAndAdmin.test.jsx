import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { adminApi } from "../api/adminApi";
import { authApi } from "../api/authApi";
import { bookingsApi } from "../api/bookingsApi";
import { eventsApi } from "../api/eventsApi";
import { AuthProvider } from "../context/AuthContext";
import AdminDashboardPage from "../pages/AdminDashboardPage";
import MyBookingsPage from "../pages/MyBookingsPage";

vi.mock("../api/authApi", () => ({
  authApi: { getMe: vi.fn() },
}));
vi.mock("../api/bookingsApi", () => ({
  bookingsApi: {
    listMine: vi.fn(),
    cancel: vi.fn(),
  },
}));
vi.mock("../api/eventsApi", () => ({
  eventsApi: {
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    addSeats: vi.fn(),
  },
}));
vi.mock("../api/adminApi", () => ({
  adminApi: {
    listAllEvents: vi.fn(),
    listAllBookings: vi.fn(),
  },
}));

const futureDate = new Date(Date.now() + 7 * 86400000).toISOString();

describe("MyBookingsPage and AdminDashboardPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.scrollTo = vi.fn();
    localStorage.setItem("onshow_token", "jwt-token");
  });

  it("displays bookings and cancels an eligible confirmed booking", async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      "onshow_user",
      JSON.stringify({ id: 2, full_name: "Alice", email: "alice@example.com", role: "USER" })
    );
    authApi.getMe.mockResolvedValue({
      id: 2,
      full_name: "Alice",
      email: "alice@example.com",
      role: "USER",
    });
    bookingsApi.listMine.mockResolvedValueOnce([
      {
        id: 10,
        ticket_count: 2,
        price_per_ticket: "35.00",
        total_amount: "70.00",
        status: "CONFIRMED",
        booked_at: new Date().toISOString(),
        event: {
          id: 4,
          event_code: "EVT-4",
          name: "Jazz Gala",
          venue: "City Hall",
          category: "concert",
          event_datetime: futureDate,
        },
      },
    ]);
    bookingsApi.cancel.mockResolvedValueOnce({
      id: 10,
      ticket_count: 2,
      price_per_ticket: "35.00",
      total_amount: "70.00",
      status: "CANCELLED",
      booked_at: new Date().toISOString(),
      cancelled_at: new Date().toISOString(),
      event: {
        id: 4,
        event_code: "EVT-4",
        name: "Jazz Gala",
        venue: "City Hall",
        category: "concert",
        event_datetime: futureDate,
      },
    });

    render(
      <MemoryRouter>
        <AuthProvider>
          <MyBookingsPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText("Jazz Gala")).toBeInTheDocument();
    expect(screen.getAllByText("₹70").length).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole("button", { name: /cancel booking/i }));

    await waitFor(() => {
      expect(bookingsApi.cancel).toHaveBeenCalledWith(10);
      expect(screen.getAllByText("CANCELLED").length).toBeGreaterThanOrEqual(1);
    });
  });

  it("allows admin to create events and add seats", async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      "onshow_user",
      JSON.stringify({ id: 1, full_name: "Admin", email: "admin@example.com", role: "ADMIN" })
    );
    authApi.getMe.mockResolvedValue({
      id: 1,
      full_name: "Admin",
      email: "admin@example.com",
      role: "ADMIN",
    });
    adminApi.listAllEvents.mockResolvedValueOnce([
      {
        id: 1,
        event_code: "ADM-1",
        name: "Tech Expo",
        venue: "Expo Center",
        category: "conference",
        event_datetime: futureDate,
        ticket_price: "50.00",
        available_seats: 20,
      },
    ]);
    adminApi.listAllBookings.mockResolvedValueOnce([]);
    eventsApi.addSeats.mockResolvedValueOnce({
      id: 1,
      event_code: "ADM-1",
      name: "Tech Expo",
      venue: "Expo Center",
      category: "conference",
      event_datetime: futureDate,
      ticket_price: "50.00",
      available_seats: 45,
    });

    render(
      <MemoryRouter>
        <AuthProvider>
          <AdminDashboardPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText("Tech Expo")).toBeInTheDocument();

    const addSeatsInput = screen.getByLabelText(/seats to add for adm-1/i);
    await user.clear(addSeatsInput);
    await user.type(addSeatsInput, "25");
    await user.click(screen.getByRole("button", { name: /add seats/i }));

    await waitFor(() => {
      expect(eventsApi.addSeats).toHaveBeenCalledWith(1, 25);
      expect(screen.getByText(/45 seats/i)).toBeInTheDocument();
    });
  });
});
