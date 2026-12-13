import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authApi } from "../api/authApi";
import { eventsApi } from "../api/eventsApi";
import { AppRoutes } from "../App";
import { AuthProvider } from "../context/AuthContext";

vi.mock("../api/authApi", () => ({
  authApi: {
    getMe: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
  },
}));

vi.mock("../api/eventsApi", () => ({
  eventsApi: {
    listPublic: vi.fn(),
    getPublicById: vi.fn(),
    listUpcoming: vi.fn(),
    search: vi.fn(),
    getById: vi.fn(),
    submitUserEvent: vi.fn(),
    listHostedMine: vi.fn(),
  },
}));

const futureDate = new Date(Date.now() + 7 * 86400000).toISOString();

const SAMPLE_EVENT = {
  id: 1,
  event_code: "MUM-01",
  name: "Arijit Singh Live",
  venue: "DY Patil Stadium, Mumbai",
  category: "concert",
  event_datetime: futureDate,
  ticket_price: "1499.00",
  available_seats: 120,
};

describe("Guest Browsing and User Event Listing", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    window.scrollTo = vi.fn();
  });

  it("lets guests view event details without login and requires login only when clicking Book Tickets", async () => {
    const user = userEvent.setup({ delay: null });
    eventsApi.getPublicById.mockResolvedValueOnce(SAMPLE_EVENT);

    render(
      <MemoryRouter initialEntries={["/events/1"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(
      await screen.findByRole("heading", { level: 1, name: "Arijit Singh Live" })
    ).toBeInTheDocument();
    expect(eventsApi.getPublicById).toHaveBeenCalledWith("1");

    await user.click(screen.getByRole("button", { name: /book tickets/i }));
    expect(await screen.findByRole("heading", { name: /sign in to your account/i })).toBeInTheDocument();
  });

  it("redirects guest clicking List Your Event to login, and lets regular USER submit an event", async () => {
    const user = userEvent.setup({ delay: null });
    eventsApi.listPublic.mockResolvedValueOnce([SAMPLE_EVENT]);

    const { unmount } = render(
      <MemoryRouter initialEntries={["/"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findAllByText("Arijit Singh Live")).not.toHaveLength(0);
    await user.click(screen.getByRole("link", { name: /list your event/i }));
    expect(await screen.findByRole("heading", { name: /sign in to your account/i })).toBeInTheDocument();
    unmount();

    // Now render as regular authenticated USER
    localStorage.setItem("onshow_token", "user-jwt");
    localStorage.setItem(
      "onshow_user",
      JSON.stringify({ id: 9, full_name: "Priya", email: "priya@example.com", role: "USER" })
    );
    sessionStorage.setItem("onshow_welcome", "Welcome, Priya");
    authApi.getMe.mockResolvedValue({
      id: 9,
      full_name: "Priya",
      email: "priya@example.com",
      role: "USER",
    });
    eventsApi.listUpcoming.mockResolvedValue([SAMPLE_EVENT]);
    eventsApi.submitUserEvent.mockResolvedValueOnce({
      id: 22,
      event_code: "INDIE-22",
      name: "Indie Acoustic Night",
      venue: "Bandra, Mumbai",
      category: "concert",
      event_datetime: futureDate,
      ticket_price: "599.00",
      available_seats: 60,
      created_by_user_id: 9,
    });

    eventsApi.listHostedMine.mockResolvedValueOnce([
      {
        id: 22,
        event_code: "INDIE-22",
        name: "Indie Acoustic Night",
        venue: "Bandra, Mumbai",
        category: "concert",
        event_datetime: futureDate,
        ticket_price: "599.00",
        available_seats: 60,
        total_seats: 60,
        confirmed_bookings_count: 0,
        tickets_sold: 0,
        total_revenue: "0.00",
      },
    ]);

    render(
      <MemoryRouter initialEntries={["/"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText("Welcome, Priya")).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: /list your event/i }));
    expect(await screen.findByRole("heading", { name: /create & list your event/i })).toBeInTheDocument();

    await user.type(screen.getByLabelText(/event code/i), "INDIE-22");
    await user.type(screen.getByLabelText(/event title/i), "Indie Acoustic Night");
    await user.type(screen.getByLabelText(/start date/i), "2027-02-10");
    await user.type(screen.getByLabelText(/start time/i), "19:00");
    await user.type(screen.getByLabelText(/venue name/i), "Bandra, Mumbai");
    await user.type(screen.getAllByLabelText(/tier price/i)[0], "599");
    await user.type(screen.getAllByLabelText(/tier quantity/i)[0], "60");
    await user.click(screen.getByLabelText(/i agree to onshow host terms/i));
    await user.click(screen.getByRole("button", { name: /publish event/i }));

    await waitFor(() => {
      expect(eventsApi.submitUserEvent).toHaveBeenCalledWith(
        expect.objectContaining({ event_code: "INDIE-22", name: "Indie Acoustic Night" })
      );
      expect(screen.getByRole("status")).toHaveTextContent(/listed/i);
    });
  }, 15000);
});
