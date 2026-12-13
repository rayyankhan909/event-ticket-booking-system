import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppRoutes } from "../App";
import { authApi } from "../api/authApi";
import { bookingsApi } from "../api/bookingsApi";
import { eventsApi } from "../api/eventsApi";
import { paymentsApi } from "../api/paymentsApi";
import { seatsApi } from "../api/seatsApi";
import { AuthProvider } from "../context/AuthContext";
import HostedEventDetailPage from "../pages/HostedEventDetailPage";
import ListEventPage from "../pages/ListEventPage";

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
    submitUserEvent: vi.fn(),
    getHostedById: vi.fn(),
    listHostedMine: vi.fn(),
    updateHosted: vi.fn(),
  },
}));

vi.mock("../api/seatsApi", () => ({
  seatsApi: {
    getPublicMap: vi.fn(),
    getMap: vi.fn(),
    reserve: vi.fn(),
    release: vi.fn(),
  },
}));

vi.mock("../api/paymentsApi", () => ({
  paymentsApi: {
    initiateDemo: vi.fn(),
    getDemo: vi.fn(),
    confirmDemo: vi.fn(),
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

const USER = {
  id: 7,
  full_name: "Suhail Nawaz",
  email: "suhail@example.com",
  role: "USER",
};

const FUTURE_DATE = "2027-12-28T15:00:00.000Z";

const ASSIGNED_EVENT = {
  id: 10,
  event_code: "SUN-SEAT",
  name: "Sunburn Festival 2026",
  venue: "Rounded Arena, Goa",
  city: "Goa",
  category: "concert",
  seating_type: "assigned",
  seating_sections: [
    { name: "VIP Section", category: "vip", rows: ["A"], seats_per_row: 3, price: "2999.00" },
    { name: "Standard Section", category: "standard", rows: ["B"], seats_per_row: 2, price: "1499.00" },
  ],
  event_datetime: FUTURE_DATE,
  ticket_price: "1499.00",
  available_seats: 3,
  total_seats: 5,
};

const SEAT_MAP_RESPONSE = {
  event_id: 10,
  seating_type: "assigned",
  seats: [
    {
      id: 101,
      event_id: 10,
      section_name: "VIP Section",
      seat_category: "vip",
      row_label: "A",
      seat_number: "1",
      seat_order: 1,
      price: "2999.00",
      status: "AVAILABLE",
      reserved_until: null,
      reserved_by_me: false,
    },
    {
      id: 102,
      event_id: 10,
      section_name: "VIP Section",
      seat_category: "vip",
      row_label: "A",
      seat_number: "2",
      seat_order: 2,
      price: "2999.00",
      status: "BOOKED",
      reserved_until: null,
      reserved_by_me: false,
    },
    {
      id: 103,
      event_id: 10,
      section_name: "VIP Section",
      seat_category: "vip",
      row_label: "A",
      seat_number: "3",
      seat_order: 3,
      price: "2999.00",
      status: "RESERVED",
      reserved_until: "2027-12-28T14:55:00.000Z",
      reserved_by_me: false,
    },
    {
      id: 104,
      event_id: 10,
      section_name: "Standard Section",
      seat_category: "standard",
      row_label: "B",
      seat_number: "1",
      seat_order: 4,
      price: "1499.00",
      status: "AVAILABLE",
      reserved_until: null,
      reserved_by_me: false,
    },
    {
      id: 105,
      event_id: 10,
      section_name: "Standard Section",
      seat_category: "standard",
      row_label: "B",
      seat_number: "2",
      seat_order: 5,
      price: "1499.00",
      status: "AVAILABLE",
      reserved_until: null,
      reserved_by_me: false,
    },
  ],
  availability: {
    total_seats: 5,
    available_seats: 3,
    reserved_seats: 1,
    booked_seats: 1,
    availability_percentage: 60,
    categories: [
      {
        category: "vip",
        total_seats: 3,
        available_seats: 1,
        reserved_seats: 1,
        booked_seats: 1,
        availability_percentage: 33,
      },
      {
        category: "standard",
        total_seats: 2,
        available_seats: 2,
        reserved_seats: 0,
        booked_seats: 0,
        availability_percentage: 100,
      },
    ],
  },
};

function setupAuth() {
  localStorage.setItem("onshow_token", "valid-jwt");
  localStorage.setItem("onshow_user", JSON.stringify(USER));
  authApi.getMe.mockResolvedValue(USER);
}

describe("Choose Seats, Seat Reservations, Hosting & Seat Consistency", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    window.scrollTo = vi.fn();
  });

  it("navigates from assigned Event Details to Choose Seats, shows tooltip, availability, rejects unavailable seats, and flows through Payment to My Tickets", async () => {
    const user = userEvent.setup({ delay: null });
    setupAuth();
    eventsApi.getById.mockResolvedValue(ASSIGNED_EVENT);
    seatsApi.getMap.mockResolvedValue(SEAT_MAP_RESPONSE);
    seatsApi.reserve.mockResolvedValueOnce({
      event_id: 10,
      reservation_expires_at: "2027-12-28T15:10:00.000Z",
      seats: [SEAT_MAP_RESPONSE.seats[0], SEAT_MAP_RESPONSE.seats[3]],
      total_amount: "4498.00",
      availability: SEAT_MAP_RESPONSE.availability,
    });
    paymentsApi.initiateDemo.mockResolvedValueOnce({
      id: 91,
      transaction_id: "TXNSEAT01",
      user_id: 7,
      event_id: 10,
      ticket_count: 2,
      price_per_ticket: "2249.00",
      total_amount: "4498.00",
      payment_method: null,
      status: "PENDING",
      reservation_expires_at: "2027-12-28T15:10:00.000Z",
      event: ASSIGNED_EVENT,
      seats: [SEAT_MAP_RESPONSE.seats[0], SEAT_MAP_RESPONSE.seats[3]],
      booking: null,
    });
    const confirmedBooking = {
      id: 301,
      booking_reference: "ONSEAT301AB",
      user_id: 7,
      event_id: 10,
      ticket_count: 2,
      price_per_ticket: "2249.00",
      total_amount: "4498.00",
      status: "CONFIRMED",
      booked_at: "2026-12-13T10:00:00.000Z",
      event: ASSIGNED_EVENT,
      seats: [
        {
          id: 1,
          section_name: "VIP Section",
          seat_category: "vip",
          row_label: "A",
          seat_number: "1",
          price_at_booking: "2999.00",
        },
        {
          id: 2,
          section_name: "Standard Section",
          seat_category: "standard",
          row_label: "B",
          seat_number: "1",
          price_at_booking: "1499.00",
        },
      ],
    };
    paymentsApi.confirmDemo.mockResolvedValueOnce({
      id: 91,
      transaction_id: "TXNSEAT01",
      user_id: 7,
      event_id: 10,
      ticket_count: 2,
      price_per_ticket: "2249.00",
      total_amount: "4498.00",
      payment_method: "upi",
      status: "SUCCEEDED",
      event: ASSIGNED_EVENT,
      seats: [SEAT_MAP_RESPONSE.seats[0], SEAT_MAP_RESPONSE.seats[3]],
      booking: confirmedBooking,
    });
    bookingsApi.listMine.mockResolvedValueOnce([confirmedBooking]);

    render(
      <MemoryRouter initialEntries={["/events/10"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    // EventDetailsPage shows assigned seating badge and navigates to Choose Seats
    const chooseBtn = await screen.findByRole("button", { name: /choose seats|book tickets/i });
    await user.click(chooseBtn);

    expect(await screen.findByText(/1\. choose seats/i)).toBeInTheDocument();
    expect(screen.getByText(/60%/)).toBeInTheDocument();

    // Unavailable seats are disabled
    const bookedSeatBtn = screen.getByRole("button", { name: /vip section row a seat 2/i });
    const reservedSeatBtn = screen.getByRole("button", { name: /vip section row a seat 3/i });
    expect(bookedSeatBtn).toBeDisabled();
    expect(reservedSeatBtn).toBeDisabled();

    // Hovering occupied seat also shows smooth tooltip without layout jump
    fireEvent.mouseEnter(bookedSeatBtn);
    expect(screen.getByRole("tooltip")).toHaveTextContent(/not available/i);

    // Hovering seat shows rich tooltip with row, seat, price, status
    const vipSeatBtn = screen.getByRole("button", { name: /vip section row a seat 1/i });
    fireEvent.mouseEnter(vipSeatBtn);
    expect(screen.getByRole("tooltip")).toHaveTextContent(/Row A/i);
    expect(screen.getByRole("tooltip")).toHaveTextContent(/2,999/i);

    // Select 2 seats and zoom control works
    await user.click(vipSeatBtn);
    const stdSeatBtn = screen.getByRole("button", { name: /standard section row b seat 1/i });
    await user.click(stdSeatBtn);
    expect(screen.getAllByText(/4,498/).length).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: /zoom in/i }));
    await user.click(screen.getByRole("button", { name: /reset view/i }));

    // Proceed to Payment reserves seats via backend & navigates to /payment
    await user.click(screen.getByRole("button", { name: /proceed to payment/i }));
    await waitFor(() => {
      expect(seatsApi.reserve).toHaveBeenCalledWith("10", [101, 104]);
    });

    expect(await screen.findByText("TXNSEAT01")).toBeInTheDocument();
    expect(screen.getAllByText(/Row A, Seat 1/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Row B, Seat 1/i).length).toBeGreaterThan(0);

    // Confirm demo payment
    await user.type(screen.getByPlaceholderText(/enter demo upi id/i), "suhail@upi");
    await user.click(screen.getByRole("button", { name: /verify & pay/i }));

    expect((await screen.findAllByText(/ONSEAT301AB/)).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Row A, Seat 1/i).length).toBeGreaterThan(0);

    // View My Tickets displays consistent seat numbers
    await user.click(screen.getByRole("link", { name: /view my tickets/i }));
    expect(await screen.findByText("Sunburn Festival 2026")).toBeInTheDocument();
    expect(screen.getAllByText(/VIP Section.*Row A.*Seat 1/i).length).toBeGreaterThan(0);
  });

  it("allows host to configure Assigned Seating with live preview in ListEventPage and views seat availability in Hosted Analytics", async () => {
    const user = userEvent.setup({ delay: null });
    setupAuth();
    eventsApi.submitUserEvent.mockResolvedValueOnce({
      ...ASSIGNED_EVENT,
      id: 99,
    });

    const { unmount } = render(
      <MemoryRouter initialEntries={["/list-event"]}>
        <AuthProvider>
          <ListEventPage />
        </AuthProvider>
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/event title/i), "Assigned Arena Show");
    await user.type(screen.getByLabelText(/event code/i), "ARENA-1");
    await user.type(screen.getByLabelText(/^start date$/i), "2027-12-20");
    await user.type(screen.getByLabelText(/venue name/i), "Main Stadium");

    // Switch Seating Type to Assigned Seating
    await user.click(screen.getByRole("button", { name: /assigned seating/i }));
    expect(screen.getByText(/seating layout preview/i)).toBeInTheDocument();

    // Fill section values (VIP Section preset row inputs)
    await user.clear(screen.getByLabelText(/section name/i));
    await user.type(screen.getByLabelText(/section name/i), "VIP Floor");
    await user.clear(screen.getByLabelText(/row labels/i));
    await user.type(screen.getByLabelText(/row labels/i), "A, B");
    await user.clear(screen.getByLabelText(/seats per row/i));
    await user.type(screen.getByLabelText(/seats per row/i), "5");
    await user.clear(screen.getByLabelText(/section price/i));
    await user.type(screen.getByLabelText(/section price/i), "2500");

    await user.click(screen.getByRole("checkbox", { name: /terms/i }));
    await user.click(screen.getByRole("button", { name: /publish event/i }));

    await waitFor(() => {
      expect(eventsApi.submitUserEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          seating_type: "assigned",
          available_seats: 10,
          seating_sections: [
            expect.objectContaining({
              name: "VIP Floor",
              rows: ["A", "B"],
              seats_per_row: 5,
              price: "2500.00",
            }),
          ],
        })
      );
    });
    unmount();

    // HostedEventDetailPage renders real seat_availability metrics
    eventsApi.listHostedMine.mockResolvedValueOnce([ASSIGNED_EVENT]);
    eventsApi.getHostedById.mockResolvedValueOnce({
      ...ASSIGNED_EVENT,
      confirmed_bookings_count: 1,
      tickets_sold: 2,
      total_revenue: "4498.00",
      seat_availability: SEAT_MAP_RESPONSE.availability,
      bookings: [
        {
          id: 301,
          attendee_name: "Suhail Nawaz",
          ticket_count: 2,
          price_per_ticket: "2249.00",
          total_amount: "4498.00",
          status: "CONFIRMED",
          booked_at: "2026-12-13T10:00:00.000Z",
          seats: [
            {
              id: 1,
              section_name: "VIP Section",
              seat_category: "vip",
              row_label: "A",
              seat_number: "1",
              price_at_booking: "2999.00",
            },
          ],
        },
      ],
    });

    render(
      <MemoryRouter initialEntries={["/hosted-events/10"]}>
        <AuthProvider>
          <HostedEventDetailPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText(/60%/)).toBeInTheDocument();
    expect(screen.getByText(/Row A, Seat 1/i)).toBeInTheDocument();
  });
});
