import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authApi } from "../api/authApi";
import { bookingsApi } from "../api/bookingsApi";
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
    listUpcoming: vi.fn(),
    search: vi.fn(),
    getById: vi.fn(),
    getPublicById: vi.fn(),
  },
}));

vi.mock("../api/bookingsApi", () => ({
  bookingsApi: {
    listMine: vi.fn(),
    cancel: vi.fn(),
    bookTickets: vi.fn(),
  },
}));

const futureDate = new Date(Date.now() + 7 * 86400000).toISOString();
const pastDate = new Date(Date.now() - 3 * 86400000).toISOString();

const AUTH_USER = {
  id: 14,
  full_name: "Suhail Nawaz",
  email: "suhailnawaz26@gmail.com",
  role: "USER",
  created_at: "2026-12-01T10:00:00Z",
  last_login_at: "2026-12-12T18:00:00Z",
};

const UPCOMING_EVENT = {
  id: 1,
  event_code: "SUN-26",
  name: "Sunburn Festival 2026",
  venue: "Vagator, Goa",
  category: "concert",
  event_datetime: futureDate,
  ticket_price: "2999.00",
  available_seats: 120,
};

function setupAuthenticatedUser() {
  localStorage.setItem("onshow_token", "valid-jwt");
  localStorage.setItem("onshow_user", JSON.stringify(AUTH_USER));
  authApi.getMe.mockResolvedValue(AUTH_USER);
}

describe("User Profile Side Panel & Full Account Page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    window.scrollTo = vi.fn();
  });

  it("redirects unauthenticated user visiting /account to /login", async () => {
    render(
      <MemoryRouter initialEntries={["/account"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByRole("heading", { name: /sign in to your account/i })).toBeInTheDocument();
  });

  it("opens profile side panel from homepage header and closes via close button, backdrop, and Escape", async () => {
    const user = userEvent.setup();
    setupAuthenticatedUser();
    eventsApi.listUpcoming.mockResolvedValue([UPCOMING_EVENT]);

    render(
      <MemoryRouter initialEntries={["/"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    const profileTrigger = await screen.findByRole("button", { name: /hi, suhail nawaz/i });
    await user.click(profileTrigger);

    const drawer = await screen.findByRole("dialog", { name: /account menu/i });
    expect(within(drawer).getByText(/hey, suhail nawaz!/i)).toBeInTheDocument();
    expect(within(drawer).getByRole("button", { name: /edit profile/i })).toBeInTheDocument();
    expect(within(drawer).getByRole("button", { name: /notifications/i })).toBeInTheDocument();
    expect(within(drawer).getByRole("button", { name: /your orders/i })).toBeInTheDocument();
    expect(within(drawer).getByRole("button", { name: /saved events & wishlist/i })).toBeInTheDocument();
    expect(within(drawer).getByRole("button", { name: /past bookings/i })).toBeInTheDocument();
    expect(within(drawer).getByRole("button", { name: /saved payments & cards/i })).toBeInTheDocument();
    expect(within(drawer).getByRole("button", { name: /help & support/i })).toBeInTheDocument();
    expect(within(drawer).getByRole("button", { name: /settings & security/i })).toBeInTheDocument();
    expect(within(drawer).getByRole("button", { name: /sign out/i })).toBeInTheDocument();

    // Close with Escape
    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByText(/hey, suhail nawaz!/i)).not.toBeInTheDocument();
    });

    // Re-open and close with backdrop
    await user.click(profileTrigger);
    expect(await screen.findByText(/hey, suhail nawaz!/i)).toBeInTheDocument();
    await user.click(screen.getByTestId("profile-drawer-backdrop"));
    await waitFor(() => {
      expect(screen.queryByText(/hey, suhail nawaz!/i)).not.toBeInTheDocument();
    });

    // Re-open and close with close button
    await user.click(profileTrigger);
    expect(await screen.findByText(/hey, suhail nawaz!/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /close profile panel/i }));
    await waitFor(() => {
      expect(screen.queryByText(/hey, suhail nawaz!/i)).not.toBeInTheDocument();
    });
  });

  it("navigates from side panel to full /account page, displays real orders and past bookings, and supports Sign Out", async () => {
    const user = userEvent.setup();
    setupAuthenticatedUser();
    eventsApi.listUpcoming.mockResolvedValue([UPCOMING_EVENT]);
    eventsApi.listPublic.mockResolvedValue([UPCOMING_EVENT]);

    bookingsApi.listMine.mockResolvedValue([
      {
        id: 101,
        ticket_count: 2,
        price_per_ticket: "2999.00",
        total_amount: "5998.00",
        status: "CONFIRMED",
        booked_at: "2026-12-10T10:00:00Z",
        event: UPCOMING_EVENT,
      },
      {
        id: 88,
        ticket_count: 1,
        price_per_ticket: "799.00",
        total_amount: "799.00",
        status: "CONFIRMED",
        booked_at: "2026-11-01T10:00:00Z",
        event: {
          id: 9,
          event_code: "PAST-88",
          name: "Past Comedy Special",
          venue: "Siri Fort, New Delhi",
          category: "theatre",
          event_datetime: pastDate,
          ticket_price: "799.00",
        },
      },
    ]);

    render(
      <MemoryRouter initialEntries={["/"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    await user.click(await screen.findByRole("button", { name: /hi, suhail nawaz/i }));
    await user.click(screen.getByRole("button", { name: /your orders/i }));

    expect(await screen.findByRole("heading", { name: /my account/i })).toBeInTheDocument();
    expect(await screen.findByText("Sunburn Festival 2026")).toBeInTheDocument();

    // Switch to Past Bookings
    await user.click(screen.getByRole("button", { name: /^past bookings$/i }));
    expect(await screen.findByText("Past Comedy Special")).toBeInTheDocument();
    expect(screen.queryByText("Sunburn Festival 2026")).not.toBeInTheDocument();

    // Switch to Profile & Details
    await user.click(screen.getByRole("button", { name: /^profile & details$/i }));
    expect(await screen.findByText(/account role/i)).toBeInTheDocument();
    expect((await screen.findAllByText("suhailnawaz26@gmail.com")).length).toBeGreaterThanOrEqual(2);

    // Switch to Saved Events & Wishlist and Saved Payments & Cards
    await user.click(screen.getByRole("button", { name: /^saved events & wishlist$/i }));
    expect(await screen.findByText(/not yet supported/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^saved payments & cards$/i }));
    expect(await screen.findByText(/not stored/i)).toBeInTheDocument();

    // Sign out from side panel clears auth and returns to homepage
    await user.click(await screen.findByRole("button", { name: /hi, suhail nawaz/i }));
    await user.click(screen.getByRole("button", { name: /sign out/i }));
    expect(await screen.findByRole("link", { name: /sign in \/ register/i })).toBeInTheDocument();
  });

  it("shows empty bookings state with real trending events on /account?tab=orders", async () => {
    setupAuthenticatedUser();
    bookingsApi.listMine.mockResolvedValueOnce([]);
    eventsApi.listUpcoming.mockResolvedValueOnce([UPCOMING_EVENT]);

    render(
      <MemoryRouter initialEntries={["/account?tab=orders"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText(/you have no bookings\./i)).toBeInTheDocument();
    expect(await screen.findByText("Sunburn Festival 2026")).toBeInTheDocument();
  });
});
