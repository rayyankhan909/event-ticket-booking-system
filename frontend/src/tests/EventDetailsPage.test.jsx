import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authApi } from "../api/authApi";
import { bookingsApi } from "../api/bookingsApi";
import { eventsApi } from "../api/eventsApi";
import { paymentsApi } from "../api/paymentsApi";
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
  },
}));

vi.mock("../api/bookingsApi", () => ({
  bookingsApi: {
    bookTickets: vi.fn(),
    downloadPdf: vi.fn(),
  },
}));

vi.mock("../api/paymentsApi", () => ({
  paymentsApi: {
    initiateDemo: vi.fn(),
    getDemo: vi.fn(),
    confirmDemo: vi.fn(),
  },
}));

const futureDate = new Date(Date.now() + 7 * 86400000).toISOString();
const pastDate = new Date(Date.now() - 2 * 86400000).toISOString();

const BASE_EVENT = {
  id: 1,
  event_code: "SUN-26",
  name: "Sunburn Festival 2026",
  venue: "Vagator Beach, Goa",
  category: "concert",
  event_datetime: futureDate,
  ticket_price: "2999.00",
  available_seats: 15,
};

function setupAuthenticatedUser() {
  localStorage.setItem("onshow_token", "valid-jwt");
  localStorage.setItem(
    "onshow_user",
    JSON.stringify({
      id: 14,
      full_name: "Rayyan Khan",
      email: "rayyan@example.com",
      role: "USER",
    })
  );
  authApi.getMe.mockResolvedValue({
    id: 14,
    full_name: "Rayyan Khan",
    email: "rayyan@example.com",
    role: "USER",
  });
}

describe("Event Details Page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    window.scrollTo = vi.fn();
  });

  it("navigates from clicked homepage event card, renders reference sections without fabricated optional fields, and handles Read More, Terms, Share, and Wishlist", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    eventsApi.listPublic.mockResolvedValueOnce([BASE_EVENT]);
    eventsApi.getPublicById.mockResolvedValueOnce(BASE_EVENT);

    render(
      <MemoryRouter initialEntries={["/"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    const cardHeading = (await screen.findAllByRole("heading", { name: "Sunburn Festival 2026" }))[0];
    await user.click(cardHeading);

    // Breadcrumb navigation and OnShow header + hero image + footer reused
    const breadcrumb = await screen.findByRole("navigation", { name: /breadcrumb/i });
    expect(breadcrumb).toHaveTextContent(/home/i);
    expect(breadcrumb).toHaveTextContent(/concert & music/i);
    expect(breadcrumb).toHaveTextContent(/sunburn festival 2026/i);

    const heroBanner = screen.getByTestId("event-hero-banner");
    expect(heroBanner).toHaveClass("w-full");
    expect(heroBanner.className).not.toMatch(/rounded-2xl/);
    expect(heroBanner.className).toMatch(/lg:h-\[420px\]/);

    // Hero comes after breadcrumb in document order
    expect(
      breadcrumb.compareDocumentPosition(heroBanner) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    expect(screen.getByTestId("venue-map-preview")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Sunburn Festival 2026" })).toBeInTheDocument();
    expect(screen.getByAltText("Sunburn Festival 2026 banner")).toHaveAttribute(
      "src",
      "/images/categories/concert.png"
    );

    // Real availability indicator from available_seats=15 and map links using venue
    expect(screen.getByText(/selling fast/i)).toBeInTheDocument();
    const mapLinks = screen.getAllByRole("link", { name: /view on map/i });
    expect(mapLinks.length).toBeGreaterThanOrEqual(1);
    expect(mapLinks[0]).toHaveAttribute(
      "href",
      expect.stringContaining(encodeURIComponent("Vagator Beach, Goa"))
    );

    // Optional Artists Lineup & Rating must be hidden when not present in backend data
    expect(screen.queryByRole("heading", { name: /artists lineup/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/reviews\)/i)).not.toBeInTheDocument();

    // Expandable About -> Read More / Read Less
    await user.click(screen.getByRole("button", { name: /read more/i }));
    expect(screen.getByRole("button", { name: /read less/i })).toBeInTheDocument();
    expect(screen.getByText(/remaining seats:/i)).toBeInTheDocument();

    // Expandable Event Terms & Guidelines
    const termsBtn = screen.getByRole("button", { name: /event terms & guidelines/i });
    expect(termsBtn).toHaveAttribute("aria-expanded", "false");
    await user.click(termsBtn);
    expect(termsBtn).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByText(/cancelled by the booking owner before the event start time/i)
    ).toBeInTheDocument();

    // Share copy-link fallback
    await user.click(screen.getByRole("button", { name: /^share$/i }));
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/link copied to clipboard/i)).toBeInTheDocument();

    // Wishlist reports missing backend support instead of faking
    await user.click(screen.getByRole("button", { name: /add to wishlist/i }));
    expect(await screen.findByText(/wishlist.*not.*supported/i)).toBeInTheDocument();

    // Reused HomeFooter credit at bottom
    expect(screen.getByText(/made by rayyan/i)).toBeInTheDocument();
  });

  it("renders optional description, artists lineup, rating, and native share when provided by data", async () => {
    const user = userEvent.setup();
    const nativeShare = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", { value: nativeShare, configurable: true });

    eventsApi.getPublicById.mockResolvedValueOnce({
      ...BASE_EVENT,
      rating: 4.8,
      reviews_count: "12.4K",
      duration: "3 Days",
      description:
        "Asia's biggest electronic dance music festival featuring international stage production, sound design, beachside culinary zones, and unforgettable sunset performances across three full days in Goa.",
      artists: [
        { name: "Martin Garrix", image: "/images/categories/concert.png" },
        "Alan Walker",
      ],
    });

    render(
      <MemoryRouter initialEntries={["/events/1"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText(/4\.8/)).toBeInTheDocument();
    expect(screen.getByText(/3 Days/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /artists lineup/i })).toBeInTheDocument();
    expect(screen.getByAltText("Martin Garrix")).toHaveAttribute(
      "src",
      "/images/categories/concert.png"
    );
    expect(screen.getByText("Martin Garrix")).toBeInTheDocument();
    expect(screen.getByText("Alan Walker")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /read more/i }));
    expect(screen.getByText(/unforgettable sunset performances/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^share$/i }));
    expect(nativeShare).toHaveBeenCalledTimes(1);
  });

  it("redirects guest clicking Book Tickets to /login and returns them to open booking modal after login", async () => {
    const user = userEvent.setup();
    eventsApi.getPublicById.mockResolvedValueOnce(BASE_EVENT);
    authApi.login.mockResolvedValueOnce({
      access_token: "fresh-jwt",
      token_type: "bearer",
      is_first_login: false,
      user: {
        id: 14,
        full_name: "Rayyan Khan",
        email: "rayyan@example.com",
        role: "USER",
      },
    });
    authApi.getMe.mockResolvedValueOnce({
      id: 14,
      full_name: "Rayyan Khan",
      email: "rayyan@example.com",
      role: "USER",
    });
    eventsApi.getById.mockResolvedValueOnce(BASE_EVENT);

    render(
      <MemoryRouter initialEntries={["/events/1"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    const bookBtn = await screen.findByRole("button", { name: /book tickets/i });
    await user.click(bookBtn);

    expect(await screen.findByRole("heading", { name: /sign in to your account/i })).toBeInTheDocument();

    await user.type(screen.getByLabelText(/email address/i), "rayyan@example.com");
    await user.type(screen.getByLabelText(/^password$/i), "Password123");
    await user.click(screen.getByRole("button", { name: /^sign in$/i }));

    expect(
      await screen.findByRole("heading", { name: /book tickets — sunburn festival 2026/i })
    ).toBeInTheDocument();
  });

  it("allows authenticated user to proceed from ticket selection through demo payment confirmation", async () => {
    const user = userEvent.setup();
    setupAuthenticatedUser();
    eventsApi.getById.mockResolvedValue({ ...BASE_EVENT, available_seats: 30 });
    paymentsApi.initiateDemo.mockResolvedValueOnce({
      id: 10,
      transaction_id: "TXN99887766",
      user_id: 14,
      event_id: 1,
      ticket_count: 2,
      price_per_ticket: "2999.00",
      total_amount: "5998.00",
      payment_method: null,
      status: "PENDING",
      event: { ...BASE_EVENT, available_seats: 30 },
      booking: null,
    });
    paymentsApi.confirmDemo.mockResolvedValueOnce({
      id: 10,
      transaction_id: "TXN99887766",
      user_id: 14,
      event_id: 1,
      ticket_count: 2,
      price_per_ticket: "2999.00",
      total_amount: "5998.00",
      payment_method: "upi",
      status: "SUCCEEDED",
      event: { ...BASE_EVENT, available_seats: 28 },
      booking: {
        id: 77,
        booking_reference: "ON77EVENT88",
        user_id: 14,
        event_id: 1,
        ticket_count: 2,
        price_per_ticket: "2999.00",
        total_amount: "5998.00",
        status: "CONFIRMED",
        booked_at: new Date().toISOString(),
        event: { ...BASE_EVENT, available_seats: 28 },
      },
    });

    render(
      <MemoryRouter initialEntries={["/events/1"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    await user.click(await screen.findByRole("button", { name: /book tickets/i }));
    const qtyInput = await screen.findByLabelText(/number of tickets/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, "2");
    await user.click(screen.getByRole("button", { name: /proceed to payment/i }));

    expect(await screen.findByText("TXN99887766")).toBeInTheDocument();
    await user.type(screen.getByPlaceholderText(/enter demo upi id/i), "rayyan@upi");
    await user.click(screen.getByRole("button", { name: /verify & pay/i }));

    expect((await screen.findAllByText(/ON77EVENT88/)).length).toBeGreaterThan(0);
  });

  it("displays loading state, API error state, and disabled sold-out / past-event booking states", async () => {
    eventsApi.getPublicById.mockRejectedValueOnce({
      response: { data: { detail: "Event not found." } },
    });

    const { unmount } = render(
      <MemoryRouter initialEntries={["/events/999"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(/loading event details/i)).toBeInTheDocument();
    expect(await screen.findByRole("alert")).toHaveTextContent("Event not found.");
    unmount();

    // Sold-out state
    eventsApi.getPublicById.mockResolvedValueOnce({ ...BASE_EVENT, available_seats: 0 });
    const soldOutView = render(
      <MemoryRouter initialEntries={["/events/1"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );
    const soldOutBtn = await soldOutView.findByRole("button", { name: /sold out/i });
    expect(soldOutBtn).toBeDisabled();
    soldOutView.unmount();

    // Past-event state
    eventsApi.getPublicById.mockResolvedValueOnce({ ...BASE_EVENT, event_datetime: pastDate });
    render(
      <MemoryRouter initialEntries={["/events/1"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );
    const startedBtn = await screen.findByRole("button", { name: /event started/i });
    expect(startedBtn).toBeDisabled();
  });
});
