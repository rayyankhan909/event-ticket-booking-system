import { render, screen, waitFor, within } from "@testing-library/react";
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
    listHostedMine: vi.fn(),
    getHostedById: vi.fn(),
    updateHosted: vi.fn(),
    addHostedSeats: vi.fn(),
    removeHosted: vi.fn(),
  },
}));

const futureDate = "2027-04-15T18:30:00.000Z";

const HOST_USER = {
  id: 9,
  full_name: "Suhail Nawaz",
  email: "suhail@example.com",
  role: "USER",
};

const HOSTED_EVENT = {
  id: 11,
  event_code: "SUN-26",
  name: "Sunburn Festival 2026",
  venue: "Vagator Beach, Goa",
  category: "concert",
  event_datetime: futureDate,
  end_datetime: "2027-04-15T22:30:00.000Z",
  ticket_price: "999.00",
  available_seats: 46,
  total_seats: 50,
  description: "Electronic dance festival by sunset.",
  banner_image: "/images/categories/concert.png",
  artists: ["Martin Garrix"],
  venue_type: "physical",
  city: "Goa",
  confirmed_bookings_count: 1,
  tickets_sold: 4,
  total_revenue: "3996.00",
  created_at: "2026-12-10T10:00:00.000Z",
  bookings: [
    {
      id: 501,
      attendee_name: "Priya",
      ticket_count: 4,
      price_per_ticket: "999.00",
      total_amount: "3996.00",
      status: "CONFIRMED",
      booked_at: "2026-12-13T09:30:00.000Z",
      cancelled_at: null,
    },
    {
      id: 502,
      attendee_name: "Arjun",
      ticket_count: 2,
      price_per_ticket: "999.00",
      total_amount: "1998.00",
      status: "CANCELLED",
      booked_at: "2026-12-12T08:00:00.000Z",
      cancelled_at: "2026-12-12T12:00:00.000Z",
    },
  ],
};

function setupHostAuth() {
  localStorage.setItem("onshow_token", "host-jwt");
  localStorage.setItem("onshow_user", JSON.stringify(HOST_USER));
  authApi.getMe.mockResolvedValue(HOST_USER);
}

describe("Event Analytics Dashboard Redesign, Delete & Settings", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    window.scrollTo = vi.fn();
  });

  it("renders sidebar navigation, real analytics metrics, Delete button after booking timing, and filters bookings without fake stats", async () => {
    const user = userEvent.setup({ delay: null });
    setupHostAuth();
    eventsApi.listHostedMine.mockResolvedValueOnce([HOSTED_EVENT]);
    eventsApi.getHostedById.mockResolvedValueOnce(HOSTED_EVENT);

    render(
      <MemoryRouter initialEntries={["/hosted-events/11"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    const sidebar = await screen.findByRole("navigation", { name: /host analytics sidebar/i });
    expect(within(sidebar).getByRole("button", { name: /dashboard/i })).toBeInTheDocument();
    expect(within(sidebar).getByRole("link", { name: /my events/i })).toBeInTheDocument();
    expect(within(sidebar).getByRole("link", { name: /create event/i })).toBeInTheDocument();
    expect(within(sidebar).getByRole("button", { name: /ticket sales/i })).toBeInTheDocument();
    expect(within(sidebar).getByRole("button", { name: /settings/i })).toBeInTheDocument();

    expect(await screen.findByText(/good .* suhail!/i)).toBeInTheDocument();
    expect(screen.getByText("Total Ticket Revenue")).toBeInTheDocument();
    expect(screen.getAllByText(/₹3,996/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Seat Occupancy")).toBeInTheDocument();
    expect(screen.getByText("8%")).toBeInTheDocument();
    expect(screen.getByText(/46 seats available/i)).toBeInTheDocument();

    // Must NOT contain fabricated numbers from mockup
    expect(screen.queryByText(/₹4,85,200/)).not.toBeInTheDocument();
    expect(screen.queryByText(/main stage soundcheck/i)).not.toBeInTheDocument();

    // Ticket booking timing appears BEFORE Delete Event button
    const timingEl = screen.getByTestId("ticket-booking-timing");
    const deleteBtn = screen.getByRole("button", { name: /delete event/i });
    expect(
      timingEl.compareDocumentPosition(deleteBtn) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    // Search filters bookings
    const searchInput = screen.getByPlaceholderText(/search events, bookings, attendees/i);
    await user.type(searchInput, "Priya");
    expect(screen.getByText("Priya")).toBeInTheDocument();
    expect(screen.queryByText("Arjun")).not.toBeInTheDocument();
  });

  it("opens Delete confirmation modal and handles both blocked (409) and successful (204) event deletion", async () => {
    const user = userEvent.setup({ delay: null });
    setupHostAuth();
    eventsApi.listHostedMine.mockResolvedValue([HOSTED_EVENT]);
    eventsApi.getHostedById.mockResolvedValue(HOSTED_EVENT);
    eventsApi.removeHosted.mockRejectedValueOnce({
      response: { data: { detail: "Cannot delete an event that has existing bookings." } },
    });

    render(
      <MemoryRouter initialEntries={["/hosted-events/11"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    const deleteTrigger = await screen.findByRole("button", { name: /delete event/i });
    await user.click(deleteTrigger);

    const modal = await screen.findByRole("dialog", { name: /confirm event deletion/i });
    expect(modal).toBeInTheDocument();

    // Cancel modal does not delete
    await user.click(within(modal).getByRole("button", { name: /^cancel$/i }));
    expect(eventsApi.removeHosted).not.toHaveBeenCalled();

    // Trigger conflict 409 error
    await user.click(screen.getByRole("button", { name: /delete event/i }));
    const confirmModal = await screen.findByRole("dialog", { name: /confirm event deletion/i });
    await user.click(within(confirmModal).getByRole("button", { name: /confirm delete/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /cannot delete an event that has existing bookings/i
    );

    // Succeed deletion on unbooked event and navigate back to My Hosted Events
    eventsApi.removeHosted.mockResolvedValueOnce(undefined);
    eventsApi.listHostedMine.mockResolvedValueOnce([]);
    await user.click(screen.getByRole("button", { name: /delete event/i }));
    const confirmModal2 = await screen.findByRole("dialog", { name: /confirm event deletion/i });
    await user.click(within(confirmModal2).getByRole("button", { name: /confirm delete/i }));

    expect(await screen.findByRole("heading", { name: /my hosted events/i })).toBeInTheDocument();
  });

  it("opens Settings from sidebar, preloads current event fields, validates inputs, updates existing event ID, and reflects changes", async () => {
    const user = userEvent.setup({ delay: null });
    setupHostAuth();
    const updatedEvent = {
      ...HOSTED_EVENT,
      name: "Sunburn Goa Extended Edition",
      ticket_price: "1499.00",
    };
    eventsApi.listHostedMine.mockResolvedValue([HOSTED_EVENT]);
    eventsApi.getHostedById
      .mockResolvedValueOnce(HOSTED_EVENT)
      .mockResolvedValueOnce(updatedEvent);
    eventsApi.updateHosted.mockResolvedValueOnce(updatedEvent);

    render(
      <MemoryRouter initialEntries={["/hosted-events/11"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    const sidebar = await screen.findByRole("navigation", { name: /host analytics sidebar/i });
    await user.click(within(sidebar).getByRole("button", { name: /settings/i }));

    const titleInput = await screen.findByLabelText(/event title/i);
    expect(titleInput).toHaveValue("Sunburn Festival 2026");

    // Validation blocks blank title
    await user.clear(titleInput);
    await user.click(screen.getByRole("button", { name: /save changes/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/event title is required/i);
    expect(eventsApi.updateHosted).not.toHaveBeenCalled();

    // Update valid details
    await user.type(titleInput, "Sunburn Goa Extended Edition");
    const priceInput = screen.getByLabelText(/ticket price/i);
    await user.clear(priceInput);
    await user.type(priceInput, "1499");
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() => {
      expect(eventsApi.updateHosted).toHaveBeenCalledWith(
        "11",
        expect.objectContaining({
          name: "Sunburn Goa Extended Edition",
          ticket_price: "1499.00",
        })
      );
    });

    expect(await screen.findByText(/event settings updated successfully/i)).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Sunburn Goa Extended Edition" })
    ).toBeInTheDocument();
  }, 15000);
});
