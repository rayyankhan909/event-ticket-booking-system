import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppRoutes } from "../App";
import { authApi } from "../api/authApi";
import { bookingsApi } from "../api/bookingsApi";
import { eventsApi } from "../api/eventsApi";
import { paymentsApi } from "../api/paymentsApi";
import { AuthProvider } from "../context/AuthContext";

vi.mock("../api/authApi", () => ({
  authApi: {
    getMe: vi.fn(),
  },
}));

vi.mock("../api/eventsApi", () => ({
  eventsApi: {
    listPublic: vi.fn(),
    listUpcoming: vi.fn(),
    search: vi.fn(),
    getPublicById: vi.fn(),
    getById: vi.fn(),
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

vi.mock("../api/paymentsApi", () => ({
  paymentsApi: {
    initiateDemo: vi.fn(),
    getDemo: vi.fn(),
    confirmDemo: vi.fn(),
  },
}));

const USER = {
  id: 7,
  full_name: "Rayyan Khan",
  email: "rayyan@example.com",
  role: "USER",
};

const FUTURE_DATE = "2027-12-28T15:00:00.000Z";

const PENDING_PAYMENT = {
  id: 51,
  transaction_id: "TXN84920174",
  user_id: 7,
  event_id: 1,
  ticket_count: 2,
  price_per_ticket: "1499.00",
  total_amount: "2998.00",
  payment_method: null,
  status: "PENDING",
  failure_reason: null,
  created_at: "2026-12-13T10:00:00.000Z",
  updated_at: "2026-12-13T10:00:00.000Z",
  event: {
    id: 1,
    event_code: "SUN-26",
    name: "Sunburn Festival 2026",
    venue: "Vagator Beach, Goa",
    city: "Goa",
    category: "concert",
    event_datetime: FUTURE_DATE,
    ticket_price: "1499.00",
    available_seats: 15,
  },
  booking: null,
};

const CONFIRMED_BOOKING = {
  id: 201,
  booking_reference: "ON7K2M9P4QX",
  user_id: 7,
  event_id: 1,
  ticket_count: 2,
  price_per_ticket: "1499.00",
  total_amount: "2998.00",
  status: "CONFIRMED",
  booked_at: "2026-12-13T10:02:00.000Z",
  cancelled_at: null,
  event: PENDING_PAYMENT.event,
};

const SUCCEEDED_PAYMENT = {
  ...PENDING_PAYMENT,
  payment_method: "upi",
  status: "SUCCEEDED",
  booking: CONFIRMED_BOOKING,
};

function setupAuth() {
  localStorage.setItem("onshow_token", "valid-jwt");
  localStorage.setItem("onshow_user", JSON.stringify(USER));
  authApi.getMe.mockResolvedValue(USER);
}

describe("Payment Page & Simulated Checkout Flow", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    window.scrollTo = vi.fn();
  });

  it("redirects unauthenticated visitors on /payment to /login", async () => {
    render(
      <MemoryRouter initialEntries={["/payment?eventId=1&tickets=2"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByRole("heading", { name: /sign in to your account/i })).toBeInTheDocument();
  });

  it("renders OnShow demo checkout UI, switches payment methods, enforces terms, prevents duplicate submits, and confirms booking into My Tickets", async () => {
    const user = userEvent.setup({ delay: null });
    setupAuth();
    paymentsApi.initiateDemo.mockResolvedValueOnce(PENDING_PAYMENT);
    paymentsApi.confirmDemo.mockResolvedValueOnce(SUCCEEDED_PAYMENT);
    bookingsApi.listMine.mockResolvedValueOnce([CONFIRMED_BOOKING]);

    render(
      <MemoryRouter initialEntries={["/payment?eventId=1&tickets=2"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    // Real event summary, OnShow branding, transaction ID, and honest demo disclaimer (no PCI-DSS claims)
    expect(await screen.findByText("TXN84920174")).toBeInTheDocument();
    expect(screen.getByText("Sunburn Festival 2026")).toBeInTheDocument();
    expect(screen.getByText(/2x General Access/i)).toBeInTheDocument();
    expect(screen.getAllByText(/2,998/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/demo payment.*no real money is charged/i).length).toBeGreaterThan(0);
    expect(screen.queryByText(/pci-dss/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/liveevent/i)).not.toBeInTheDocument();

    // Switch payment methods cleanly
    await user.click(screen.getByRole("button", { name: /debit \/ credit card/i }));
    expect(screen.getByPlaceholderText(/demo card number/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /net banking/i }));
    expect(screen.getByLabelText(/select net banking/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /wallets & pay later/i }));
    expect(screen.getByRole("button", { name: /paytm wallet/i })).toBeInTheDocument();

    // Switch back to UPI
    await user.click(screen.getByRole("button", { name: /upi \(google pay/i }));
    await user.type(screen.getByPlaceholderText(/enter demo upi id/i), "rayyan@upi");

    // Must accept Terms & Conditions before paying
    const termsCheckbox = screen.getByRole("checkbox", { name: /terms & conditions/i });
    if (termsCheckbox.checked) {
      await user.click(termsCheckbox);
    }
    await user.click(screen.getByRole("button", { name: /verify & pay/i }));
    expect(screen.getByText(/please accept the terms/i)).toBeInTheDocument();
    expect(paymentsApi.confirmDemo).not.toHaveBeenCalled();

    // Accept terms & confirm payment
    await user.click(termsCheckbox);
    await user.click(screen.getByRole("button", { name: /verify & pay/i }));

    await waitFor(() => {
      expect(paymentsApi.confirmDemo).toHaveBeenCalledTimes(1);
    });
    expect(paymentsApi.confirmDemo).toHaveBeenCalledWith(
      "TXN84920174",
      expect.objectContaining({
        paymentMethod: "upi",
        simulateFailure: false,
      })
    );

    // Step 3: Confirmation renders persisted booking reference, QR code, and View My Tickets link
    expect((await screen.findAllByText(/ON7K2M9P4QX/)).length).toBeGreaterThan(0);
    expect(screen.getByTestId("ticket-qr-svg")).toBeInTheDocument();
    const myTicketsLink = screen.getByRole("link", { name: /view my tickets/i });
    expect(myTicketsLink).toHaveAttribute("href", "/my-bookings?booking=201");

    await user.click(myTicketsLink);
    expect(await screen.findByText("Sunburn Festival 2026")).toBeInTheDocument();
    expect(screen.getAllByText(/ON7K2M9P4QX/).length).toBeGreaterThan(0);
  });

  it("handles demo payment failure cleanly and allows reloading already-confirmed session on refresh", async () => {
    const user = userEvent.setup({ delay: null });
    setupAuth();
    paymentsApi.getDemo.mockResolvedValueOnce(PENDING_PAYMENT);
    paymentsApi.confirmDemo.mockRejectedValueOnce({
      response: { data: { detail: "Simulated demo payment failed. No real money was charged." } },
    });

    const { unmount } = render(
      <MemoryRouter initialEntries={["/payment?txn=TXN84920174"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText("TXN84920174")).toBeInTheDocument();
    await user.type(screen.getByPlaceholderText(/enter demo upi id/i), "fail@upi");
    await user.click(screen.getByRole("button", { name: /verify & pay/i }));

    expect(
      await screen.findByText(/simulated demo payment failed/i)
    ).toBeInTheDocument();
    expect(screen.queryByText(/ON7K2M9P4QX/)).not.toBeInTheDocument();
    unmount();

    // Refresh after confirmation: loads persisted SUCCEEDED state without re-submitting payment
    paymentsApi.getDemo.mockResolvedValueOnce(SUCCEEDED_PAYMENT);
    render(
      <MemoryRouter initialEntries={["/payment?txn=TXN84920174"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    expect((await screen.findAllByText(/ON7K2M9P4QX/)).length).toBeGreaterThan(0);
    expect(paymentsApi.confirmDemo).toHaveBeenCalledTimes(1);
  });
});
