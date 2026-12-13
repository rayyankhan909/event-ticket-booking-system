import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authApi } from "../api/authApi";
import { bookingsApi } from "../api/bookingsApi";
import { eventsApi } from "../api/eventsApi";
import { paymentsApi } from "../api/paymentsApi";
import { AppRoutes } from "../App";
import PaymentPage from "../pages/PaymentPage";
import { AuthProvider } from "../context/AuthContext";

vi.mock("../api/authApi", () => ({
  authApi: {
    getMe: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
  },
}));

vi.mock("../api/bookingsApi", () => ({
  bookingsApi: {
    bookTickets: vi.fn(),
    listMine: vi.fn(),
    cancel: vi.fn(),
    downloadPdf: vi.fn(),
  },
}));

vi.mock("../api/eventsApi", () => ({
  eventsApi: {
    listUpcoming: vi.fn(),
    listPublic: vi.fn(),
  },
}));

vi.mock("../api/paymentsApi", () => ({
  paymentsApi: {
    initiateDemo: vi.fn(),
    getDemo: vi.fn(),
    confirmDemo: vi.fn(),
  },
}));

const futureDate = "2027-12-28T15:00:00.000Z";
const pastDate = "2025-10-10T15:00:00.000Z";

const USER_PROFILE = {
  id: 7,
  full_name: "Suhail Nawaz",
  email: "suhail@example.com",
  role: "USER",
};

const UPCOMING_BOOKING = {
  id: 101,
  booking_reference: "ON7K2M9P4QX",
  user_id: 7,
  event_id: 1,
  ticket_count: 2,
  price_per_ticket: "2999.00",
  total_amount: "5998.00",
  status: "CONFIRMED",
  booked_at: "2026-11-15T10:00:00.000Z",
  cancelled_at: null,
  event: {
    id: 1,
    event_code: "SUN-26",
    name: "Sunburn Festival 2026",
    venue: "Vagator Beach, Goa",
    category: "concert",
    event_datetime: futureDate,
    end_datetime: "2027-12-30T22:00:00.000Z",
    ticket_price: "2999.00",
    banner_image: "/images/categories/concert.png",
  },
};

const PAST_BOOKING = {
  id: 88,
  booking_reference: "ON9P3A1Z8LM",
  user_id: 7,
  event_id: 2,
  ticket_count: 1,
  price_per_ticket: "799.00",
  total_amount: "799.00",
  status: "CONFIRMED",
  booked_at: "2025-10-01T10:00:00.000Z",
  cancelled_at: null,
  event: {
    id: 2,
    event_code: "PAST-88",
    name: "Past Comedy Special",
    venue: "Siri Fort, New Delhi",
    category: "theatre",
    event_datetime: pastDate,
    ticket_price: "799.00",
  },
};

function setupAuth() {
  localStorage.setItem("onshow_token", "valid-jwt");
  localStorage.setItem("onshow_user", JSON.stringify(USER_PROFILE));
  authApi.getMe.mockResolvedValue(USER_PROFILE);
}

describe("Ticket Booking & My Tickets UI Redesign", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    window.scrollTo = vi.fn();
  });

  it("prevents duplicate payment confirmations on repeated clicks and shows persistent booking reference", async () => {
    const user = userEvent.setup({ delay: null });
    setupAuth();
    paymentsApi.getDemo.mockResolvedValueOnce({
      id: 51,
      transaction_id: "TXNDUPLOCK1",
      user_id: 7,
      event_id: 1,
      ticket_count: 2,
      price_per_ticket: "2999.00",
      total_amount: "5998.00",
      payment_method: null,
      status: "PENDING",
      event: { ...UPCOMING_BOOKING.event, available_seats: 10 },
      booking: null,
    });
    let resolveConfirm;
    paymentsApi.confirmDemo.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveConfirm = resolve;
        })
    );

    render(
      <MemoryRouter initialEntries={["/payment?txn=TXNDUPLOCK1"]}>
        <AuthProvider>
          <PaymentPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText("TXNDUPLOCK1")).toBeInTheDocument();
    await user.type(screen.getByPlaceholderText(/enter demo upi id/i), "suhail@upi");

    const verifyBtn = screen.getByRole("button", { name: /verify & pay/i });
    await user.dblClick(verifyBtn);

    expect(paymentsApi.confirmDemo).toHaveBeenCalledTimes(1);

    resolveConfirm({
      id: 51,
      transaction_id: "TXNDUPLOCK1",
      user_id: 7,
      event_id: 1,
      ticket_count: 2,
      price_per_ticket: "2999.00",
      total_amount: "5998.00",
      payment_method: "upi",
      status: "SUCCEEDED",
      event: { ...UPCOMING_BOOKING.event, available_seats: 8 },
      booking: UPCOMING_BOOKING,
    });
    expect(await screen.findByText(/booking confirmed/i)).toBeInTheDocument();
    expect(screen.getAllByText(/ON7K2M9P4QX/).length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: /view my tickets/i })).toHaveAttribute(
      "href",
      "/my-bookings?booking=101"
    );
  });

  it("renders My Tickets reference layout with real unique ID, distinct QR SVG, PDF download, E-Ticket modal, Calendar/Share links, Receipt, and Past tab", async () => {
    const user = userEvent.setup({ delay: null });
    setupAuth();
    bookingsApi.listMine.mockResolvedValueOnce([UPCOMING_BOOKING, PAST_BOOKING]);
    bookingsApi.downloadPdf.mockResolvedValueOnce(undefined);

    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    render(
      <MemoryRouter initialEntries={["/my-bookings"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    const breadcrumb = await screen.findByRole("navigation", { name: /breadcrumb/i });
    expect(breadcrumb).toHaveTextContent(/my tickets/i);
    expect(screen.getByText(/welcome back, suhail nawaz/i)).toBeInTheDocument();
    expect(screen.getByText(/booking confirmed! your tickets are ready\./i)).toBeInTheDocument();

    // Ticket details, unique Booking ID, Receipt Summary, and Venue Guidelines
    expect(screen.getAllByText("Sunburn Festival 2026").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("ON7K2M9P4QX").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/order receipt summary/i)).toBeInTheDocument();
    expect(screen.getByText(/event venue & guidelines/i)).toBeInTheDocument();

    // Real dynamic QR SVG rendered
    const qrSvg = await screen.findByTestId("ticket-qr-svg");
    expect(qrSvg.tagName.toLowerCase()).toBe("svg");
    expect(qrSvg.innerHTML).toContain("<path");

    // Download PDF button calls authenticated PDF download helper
    await user.click(screen.getByRole("button", { name: /download pdf ticket/i }));
    await waitFor(() => {
      expect(bookingsApi.downloadPdf).toHaveBeenCalledWith(101, "ON7K2M9P4QX");
    });

    // View E-Ticket modal opens with full digital pass
    await user.click(screen.getByRole("button", { name: /view e-ticket/i }));
    const modal = await screen.findByRole("dialog", { name: /official onshow e-ticket/i });
    expect(within(modal).getByText("ON7K2M9P4QX")).toBeInTheDocument();
    await user.click(within(modal).getByRole("button", { name: /close/i }));

    // Calendar link includes real event details
    const calLink = screen.getByRole("link", { name: /add to calendar/i });
    expect(calLink).toHaveAttribute(
      "href",
      expect.stringContaining("Sunburn+Festival+2026")
    );

    // Share Ticket copies share message without PII email
    await user.click(screen.getByRole("button", { name: /share ticket/i }));
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0][0]).toContain("ON7K2M9P4QX");
    expect(writeText.mock.calls[0][0]).not.toContain("suhail@example.com");

    // Past Bookings tab switches cleanly to past tickets
    await user.click(screen.getByRole("button", { name: /past bookings \(1\)/i }));
    expect(await screen.findByText("Past Comedy Special")).toBeInTheDocument();
    expect(screen.getAllByText("ON9P3A1Z8LM").length).toBeGreaterThanOrEqual(1);
  });

  it("opens My Tickets page when clicking a non-cancelled order in Profile Your Orders, and does not open for cancelled orders", async () => {
    const user = userEvent.setup({ delay: null });
    setupAuth();

    const cancelledBooking = {
      ...UPCOMING_BOOKING,
      id: 109,
      booking_reference: "ONCANCEL001",
      status: "CANCELLED",
      event: {
        ...UPCOMING_BOOKING.event,
        id: 5,
        name: "Cancelled Jazz Evening",
      },
    };

    bookingsApi.listMine.mockResolvedValue([UPCOMING_BOOKING, cancelledBooking]);
    eventsApi.listUpcoming.mockResolvedValue([]);

    render(
      <MemoryRouter initialEntries={["/account?tab=orders"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    const cancelledCard = (await screen.findByText("Cancelled Jazz Evening")).closest("article");
    await user.click(cancelledCard);
    expect(screen.getByRole("heading", { name: /my account/i })).toBeInTheDocument();
    expect(screen.queryByTestId("ticket-qr-svg")).not.toBeInTheDocument();

    const confirmedCard = screen.getByText("Sunburn Festival 2026").closest("article");
    await user.click(confirmedCard);

    expect(await screen.findByTestId("ticket-qr-svg")).toBeInTheDocument();
    expect(screen.getAllByText("ON7K2M9P4QX").length).toBeGreaterThanOrEqual(2);
  });
});
