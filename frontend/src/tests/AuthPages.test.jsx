import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authApi } from "../api/authApi";
import { AuthProvider, useAuth } from "../context/AuthContext";
import LoginPage from "../pages/LoginPage";
import RegisterPage from "../pages/RegisterPage";

vi.mock("../api/authApi", () => ({
  authApi: {
    login: vi.fn(),
    register: vi.fn(),
    getMe: vi.fn(),
  },
}));

function HomeWelcomeProbe() {
  const { welcomeMessage, user } = useAuth();
  return (
    <div>
      <div>Home Destination</div>
      <div data-testid="welcome-msg">{welcomeMessage}</div>
      <div data-testid="auth-user">{user?.full_name}</div>
    </div>
  );
}

describe("Authentication Pages", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  it("renders screenshot-matched login UI, toggles password, handles errors, and redirects to homepage with first-time welcome", async () => {
    const user = userEvent.setup();
    authApi.login.mockRejectedValueOnce({
      response: { data: { detail: "Invalid email or password." } },
    });

    render(
      <MemoryRouter initialEntries={["/login"]}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/" element={<HomeWelcomeProbe />} />
            <Route path="/events" element={<div>Old Events Redirect</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByRole("heading", { name: /sign in to your account/i })).toBeInTheDocument();
    expect(
      screen.getByText(/enter your credentials to access your tickets, events, and bookings/i)
    ).toBeInTheDocument();

    const emailInput = screen.getByLabelText(/email/i);
    const passwordInput = screen.getByLabelText(/^password$/i);
    expect(passwordInput).toHaveAttribute("type", "password");

    await user.click(screen.getByRole("button", { name: /show password/i }));
    expect(passwordInput).toHaveAttribute("type", "text");

    await user.type(emailInput, "alice@example.com");
    await user.type(passwordInput, "wrongpass");
    await user.click(screen.getByRole("button", { name: /^sign in$/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password.");

    authApi.login.mockResolvedValueOnce({
      access_token: "fake-jwt",
      token_type: "bearer",
      is_first_login: true,
      user: { id: 1, full_name: "Alice Smith", email: "alice@example.com", role: "USER" },
    });

    await user.clear(passwordInput);
    await user.type(passwordInput, "Password123");
    await user.click(screen.getByLabelText(/remember me/i));
    await user.click(screen.getByRole("button", { name: /^sign in$/i }));

    await waitFor(() => {
      expect(screen.getByText("Home Destination")).toBeInTheDocument();
      expect(screen.getByTestId("welcome-msg")).toHaveTextContent("Welcome, Alice Smith");
    });
    expect(localStorage.getItem("onshow_remembered_email")).toBe("alice@example.com");
  });

  it("displays Welcome back message for returning users", async () => {
    const user = userEvent.setup();
    authApi.login.mockResolvedValueOnce({
      access_token: "fake-jwt-2",
      token_type: "bearer",
      is_first_login: false,
      user: { id: 1, full_name: "Rayyan Khan", email: "rayyan@example.com", role: "USER" },
    });

    render(
      <MemoryRouter initialEntries={["/login"]}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/" element={<HomeWelcomeProbe />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/email/i), "rayyan@example.com");
    await user.type(screen.getByLabelText(/^password$/i), "Password123");
    await user.click(screen.getByRole("button", { name: /^sign in$/i }));

    await waitFor(() => {
      expect(screen.getByText("Home Destination")).toBeInTheDocument();
      expect(screen.getByTestId("welcome-msg")).toHaveTextContent("Welcome back, Rayyan Khan");
    });
  });

  it("renders matching register UI, validates short password, and submits valid user", async () => {
    const user = userEvent.setup();
    authApi.register.mockResolvedValueOnce({
      id: 1,
      full_name: "Bob Builder",
      email: "bob@example.com",
      role: "USER",
    });

    render(
      <MemoryRouter initialEntries={["/register"]}>
        <AuthProvider>
          <Routes>
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/login" element={<div>Login Destination</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByRole("heading", { name: /create your account/i })).toBeInTheDocument();

    await user.type(screen.getByLabelText(/full name/i), "Bob Builder");
    await user.type(screen.getByLabelText(/email/i), "bob@example.com");
    await user.type(screen.getByLabelText(/^password$/i), "123");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/at least 6 characters/i);
    expect(authApi.register).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText(/^password$/i));
    await user.type(screen.getByLabelText(/^password$/i), "Password123");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    await waitFor(() => {
      expect(authApi.register).toHaveBeenCalledWith({
        full_name: "Bob Builder",
        email: "bob@example.com",
        password: "Password123",
      });
      expect(screen.getByText("Login Destination")).toBeInTheDocument();
    });
  });
});
