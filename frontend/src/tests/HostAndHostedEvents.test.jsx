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
    getHostedById: vi.fn(),
    addHostedSeats: vi.fn(),
  },
}));

const futureDate = new Date(Date.now() + 7 * 86400000).toISOString();

const AUTH_USER = {
  id: 9,
  full_name: "Suhail Nawaz",
  email: "suhail@example.com",
  role: "USER",
};

function setupAuthenticatedUser() {
  localStorage.setItem("onshow_token", "user-jwt");
  localStorage.setItem("onshow_user", JSON.stringify(AUTH_USER));
  authApi.getMe.mockResolvedValue(AUTH_USER);
}

describe("Host Your Event & My Hosted Events", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    window.scrollTo = vi.fn();
  });

  it("redirects unauthenticated visitors from /list-event and /hosted-events to /login", async () => {
    const first = render(
      <MemoryRouter initialEntries={["/list-event"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );
    expect(await screen.findByRole("heading", { name: /sign in to your account/i })).toBeInTheDocument();
    first.unmount();

    render(
      <MemoryRouter initialEntries={["/hosted-events"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );
    expect(await screen.findByRole("heading", { name: /sign in to your account/i })).toBeInTheDocument();
  });

  it("renders the Create & List Your Event form, validates required agreement/fields, submits real payload, and shows new event on My Hosted Events", async () => {
    const user = userEvent.setup({ delay: null });
    setupAuthenticatedUser();

    const createdEvent = {
      id: 42,
      event_code: "SUN-2026",
      name: "Sunburn Festival 2026",
      venue: "Vagator Beach, Goa",
      category: "concert",
      event_datetime: "2027-03-15T18:00:00.000Z",
      ticket_price: "2999.00",
      available_seats: 120,
      total_seats: 120,
      description: "Three days of sunset electronic music by the beach.",
      banner_image: "/images/categories/concert.png",
      artists: ["Martin Garrix"],
      confirmed_bookings_count: 0,
      tickets_sold: 0,
      total_revenue: "0.00",
    };

    eventsApi.submitUserEvent.mockResolvedValueOnce(createdEvent);
    eventsApi.listHostedMine.mockResolvedValueOnce([createdEvent]);

    render(
      <MemoryRouter initialEntries={["/list-event"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(
      await screen.findByRole("heading", { name: /create & list your event/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/step 1: basic details/i)).toBeInTheDocument();
    expect(screen.getByText(/step 2: date & venue/i)).toBeInTheDocument();
    expect(screen.getByText(/step 3: tickets & pricing/i)).toBeInTheDocument();
    expect(screen.getByText(/step 4: organizer details & terms/i)).toBeInTheDocument();
    expect(screen.getByText(/live event page preview/i)).toBeInTheDocument();

    // Fill basic details
    await user.type(screen.getByLabelText(/event title/i), "Sunburn Festival 2026");
    await user.type(screen.getByLabelText(/event code/i), "SUN-2026");
    await user.type(
      screen.getByLabelText(/event description/i),
      "Three days of sunset electronic music by the beach."
    );

    // Add performer chip
    const performerInput = screen.getByPlaceholderText(/add performer/i);
    await user.type(performerInput, "Martin Garrix{Enter}");
    expect(screen.getByText("Martin Garrix")).toBeInTheDocument();

    // Fill date & venue
    await user.type(screen.getByLabelText(/start date/i), "2027-03-15");
    await user.type(screen.getByLabelText(/start time/i), "18:00");
    await user.type(screen.getByLabelText(/venue name/i), "Vagator Beach, Goa");
    await user.type(screen.getByLabelText(/^city$/i), "Goa");

    // Fill first ticket tier price and quantity
    const tierPrice = screen.getAllByLabelText(/tier price/i)[0];
    const tierQty = screen.getAllByLabelText(/tier quantity/i)[0];
    await user.clear(tierPrice);
    await user.type(tierPrice, "2999");
    await user.clear(tierQty);
    await user.type(tierQty, "120");

    // Live preview updates automatically
    expect(screen.getAllByText("Sunburn Festival 2026").length).toBeGreaterThanOrEqual(1);

    // Trying to publish without checking terms shows validation error
    await user.click(screen.getByRole("button", { name: /publish event/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/agree to onshow host terms/i);
    expect(eventsApi.submitUserEvent).not.toHaveBeenCalled();

    // Check terms and publish
    await user.click(screen.getByLabelText(/i agree to onshow host terms/i));
    await user.click(screen.getByRole("button", { name: /publish event/i }));

    await waitFor(() => {
      expect(eventsApi.submitUserEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          event_code: "SUN-2026",
          name: "Sunburn Festival 2026",
          venue: "Vagator Beach, Goa",
          category: "concert",
          available_seats: 120,
          artists: ["Martin Garrix"],
        })
      );
    });

    // Navigates immediately to My Hosted Events showing the persisted event without manual reload
    expect(await screen.findByRole("heading", { name: /my hosted events/i })).toBeInTheDocument();
    expect(await screen.findByText("Sunburn Festival 2026")).toBeInTheDocument();
    expect(screen.getByText(/120 \/ 120 seats left/i)).toBeInTheDocument();
  }, 15000);

  it("displays multiple hosted events with real sales metrics and empty state on My Hosted Events", async () => {
    const user = userEvent.setup({ delay: null });
    setupAuthenticatedUser();
    eventsApi.listHostedMine.mockResolvedValueOnce([]);

    const emptyView = render(
      <MemoryRouter initialEntries={["/hosted-events"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText(/you haven't hosted any events yet/i)).toBeInTheDocument();
    const hostLinks = screen.getAllByRole("link", { name: /host your event/i });
    expect(hostLinks.length).toBeGreaterThanOrEqual(1);
    expect(hostLinks[0]).toHaveAttribute("href", "/list-event");
    emptyView.unmount();

    const hostedOne = {
      id: 11,
      event_code: "EVT-11",
      name: "Indie Rock Showcase",
      venue: "Mumbai Arena",
      category: "concert",
      event_datetime: futureDate,
      ticket_price: "999.00",
      available_seats: 40,
      total_seats: 50,
      description: "Live indie bands.",
      banner_image: "/images/categories/concert.png",
      confirmed_bookings_count: 3,
      tickets_sold: 10,
      total_revenue: "9990.00",
    };
    const hostedTwo = {
      id: 12,
      event_code: "EVT-12",
      name: "Standup Special",
      venue: "Delhi Theatre",
      category: "theatre",
      event_datetime: futureDate,
      ticket_price: "499.00",
      available_seats: 80,
      total_seats: 80,
      description: "Evening comedy night.",
      banner_image: "/images/categories/theatre.png",
      confirmed_bookings_count: 0,
      tickets_sold: 0,
      total_revenue: "0.00",
    };

    eventsApi.listHostedMine.mockResolvedValueOnce([hostedOne, hostedTwo]);
    eventsApi.getHostedById.mockResolvedValueOnce({
      ...hostedOne,
      bookings: [
        {
          id: 501,
          attendee_name: "Priya",
          ticket_count: 4,
          price_per_ticket: "999.00",
          total_amount: "3996.00",
          status: "CONFIRMED",
          booked_at: futureDate,
          cancelled_at: null,
        },
      ],
    });

    render(
      <MemoryRouter initialEntries={["/hosted-events"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText("Indie Rock Showcase")).toBeInTheDocument();
    expect(screen.getByText("Standup Special")).toBeInTheDocument();
    expect(screen.getByText(/10 tickets sold/i)).toBeInTheDocument();
    expect(screen.getByText(/₹9,990/i)).toBeInTheDocument();

    await user.click(screen.getAllByRole("link", { name: /view sales & manage/i })[0]);
    expect(await screen.findByText("Priya")).toBeInTheDocument();
    expect(screen.getAllByText(/order #501/i).length).toBeGreaterThanOrEqual(1);
  });
});
