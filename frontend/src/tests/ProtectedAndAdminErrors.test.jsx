import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { adminApi } from "../api/adminApi";
import { authApi } from "../api/authApi";
import { eventsApi } from "../api/eventsApi";
import ProtectedRoute from "../components/ProtectedRoute";
import { AuthProvider } from "../context/AuthContext";
import AdminDashboardPage from "../pages/AdminDashboardPage";

vi.mock("../api/authApi", () => ({
  authApi: { getMe: vi.fn() },
}));
vi.mock("../api/adminApi", () => ({
  adminApi: {
    listAllEvents: vi.fn(),
    listAllBookings: vi.fn(),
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

describe("Protected Routes and Admin Event Error Handling", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("redirects unauthenticated user to /login and non-admin away from /admin", async () => {
    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<div>Login Page</div>} />
            <Route
              path="/admin"
              element={
                <ProtectedRoute requireAdmin>
                  <div>Secret Admin</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByText("Login Page")).toBeInTheDocument();

    localStorage.setItem("onshow_token", "user-jwt");
    localStorage.setItem(
      "onshow_user",
      JSON.stringify({ id: 2, full_name: "Normal User", email: "u@example.com", role: "USER" })
    );
    authApi.getMe.mockResolvedValueOnce({
      id: 2,
      full_name: "Normal User",
      email: "u@example.com",
      role: "USER",
    });

    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <AuthProvider>
          <Routes>
            <Route path="/events" element={<div>Customer Events</div>} />
            <Route
              path="/admin"
              element={
                <ProtectedRoute requireAdmin>
                  <div>Secret Admin</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText("Customer Events")).toBeInTheDocument();
  });

  it("creates an event and shows API error when deleting an event with bookings", async () => {
    const user = userEvent.setup();
    localStorage.setItem("onshow_token", "admin-jwt");
    localStorage.setItem(
      "onshow_user",
      JSON.stringify({ id: 1, full_name: "Admin", email: "admin@example.com", role: "ADMIN" })
    );
    authApi.getMe.mockResolvedValueOnce({
      id: 1,
      full_name: "Admin",
      email: "admin@example.com",
      role: "ADMIN",
    });

    const futureDate = new Date(Date.now() + 5 * 86400000).toISOString();
    adminApi.listAllEvents.mockResolvedValueOnce([]);
    adminApi.listAllBookings.mockResolvedValueOnce([]);
    eventsApi.create.mockResolvedValueOnce({
      id: 7,
      event_code: "NEW-7",
      name: "Live Symphony",
      venue: "Opera House",
      category: "concert",
      event_datetime: futureDate,
      ticket_price: "75.00",
      available_seats: 120,
    });
    eventsApi.remove.mockRejectedValueOnce({
      response: { data: { detail: "Cannot delete an event that has existing bookings." } },
    });

    render(
      <MemoryRouter>
        <AuthProvider>
          <AdminDashboardPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText(/no events created yet/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/event code/i), "NEW-7");
    await user.type(screen.getByLabelText(/event name/i), "Live Symphony");
    await user.type(screen.getByLabelText(/venue/i), "Opera House");
    await user.type(screen.getByLabelText(/date & time/i), "2027-01-15T19:30");
    await user.type(screen.getByLabelText(/price/i), "75");
    await user.type(screen.getByLabelText(/^seats$/i), "120");
    await user.click(screen.getByRole("button", { name: /create event/i }));

    expect(await screen.findByText("Live Symphony")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /delete/i }));
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Cannot delete an event that has existing bookings."
      );
    });
  });
});
