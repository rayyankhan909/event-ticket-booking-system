import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import { AuthProvider } from "./context/AuthContext";
import AccountPage from "./pages/AccountPage";
import AdminDashboardPage from "./pages/AdminDashboardPage";
import ChooseSeatsPage from "./pages/ChooseSeatsPage";
import EventDetailsPage from "./pages/EventDetailsPage";
import ExploreEventsPage from "./pages/ExploreEventsPage";
import HomePage from "./pages/HomePage";
import HostedEventDetailPage from "./pages/HostedEventDetailPage";
import HostedEventsPage from "./pages/HostedEventsPage";
import ListEventPage from "./pages/ListEventPage";
import LoginPage from "./pages/LoginPage";
import MyBookingsPage from "./pages/MyBookingsPage";
import PaymentPage from "./pages/PaymentPage";
import RegisterPage from "./pages/RegisterPage";

export function AppRoutes() {
  const location = useLocation();

  useEffect(() => {
    if (!location.state?.scrollTo && !location.hash && typeof window !== "undefined") {
      window.scrollTo?.(0, 0);
    }
  }, [location.pathname, location.hash, location.state]);

  const hideDefaultNavbar =
    [
      "/",
      "/login",
      "/register",
      "/events",
      "/explore-events",
      "/account",
      "/list-event",
      "/host-event",
      "/hosted-events",
      "/my-bookings",
      "/my-tickets",
      "/payment",
    ].includes(location.pathname) ||
    /^\/events\/[^/]+(\/seats)?$/.test(location.pathname) ||
    /^\/hosted-events\/[^/]+(\/settings)?$/.test(location.pathname);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      {!hideDefaultNavbar && <Navbar />}
      <main className="flex flex-1 flex-col">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/events" element={<ExploreEventsPage />} />
          <Route path="/explore-events" element={<ExploreEventsPage />} />
          <Route path="/events/:id" element={<EventDetailsPage />} />
          <Route path="/events/:id/seats" element={<ChooseSeatsPage />} />
          <Route
            path="/list-event"
            element={
              <ProtectedRoute>
                <ListEventPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/host-event"
            element={
              <ProtectedRoute>
                <ListEventPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/hosted-events"
            element={
              <ProtectedRoute>
                <HostedEventsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/hosted-events/:id"
            element={
              <ProtectedRoute>
                <HostedEventDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/hosted-events/:id/settings"
            element={
              <ProtectedRoute>
                <HostedEventDetailPage initialSection="settings" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/account"
            element={
              <ProtectedRoute>
                <AccountPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-bookings"
            element={
              <ProtectedRoute>
                <MyBookingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-tickets"
            element={
              <ProtectedRoute>
                <MyBookingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/payment"
            element={
              <ProtectedRoute>
                <PaymentPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute requireAdmin>
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}
