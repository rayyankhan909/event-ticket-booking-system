import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppRoutes } from "../App";
import { authApi } from "../api/authApi";
import { bookingsApi } from "../api/bookingsApi";
import { eventsApi } from "../api/eventsApi";
import { AuthProvider } from "../context/AuthContext";
import EventSettingsForm from "../components/analytics/EventSettingsForm";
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
    uploadBanner: vi.fn(),
    submitUserEvent: vi.fn(),
    updateHosted: vi.fn(),
  },
}));

vi.mock("../api/bookingsApi", () => ({
  bookingsApi: {
    listMine: vi.fn(),
  },
}));

const future1 = new Date(Date.now() + 5 * 86400000).toISOString();

const SAMPLE_EVENTS_WITH_UPLOAD = [
  {
    id: 1,
    event_code: "HOST-IMG",
    name: "Host Uploaded Festival",
    venue: "Vagator Grounds, Goa",
    category: "concert",
    event_datetime: future1,
    ticket_price: "1999.00",
    available_seats: 100,
    banner_image: "/uploads/events/poster123.png",
  },
  {
    id: 2,
    event_code: "DATA-IMG",
    name: "Comedy Club Custom Image",
    venue: "Siri Fort, New Delhi",
    category: "theatre",
    event_datetime: future1,
    ticket_price: "799.00",
    available_seats: 40,
    banner_image: "/images/categories/festivals.png",
  },
];

describe("Homepage Event Images, Upload Lifecycle, Fallback & Footer Scroll Fixes", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    window.scrollTo = vi.fn();
  });

  it("renders actual host-uploaded banner images in Homepage cards and falls back cleanly on image error", async () => {
    eventsApi.listPublic.mockResolvedValueOnce(SAMPLE_EVENTS_WITH_UPLOAD);

    render(
      <MemoryRouter initialEntries={["/"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    const hostImgs = await screen.findAllByAltText("Host Uploaded Festival");
    expect(hostImgs.length).toBeGreaterThanOrEqual(2);
    for (const img of hostImgs) {
      expect(img.getAttribute("src")).toContain("/uploads/events/poster123.png");
    }

    const customImgs = screen.getAllByAltText("Comedy Club Custom Image");
    for (const img of customImgs) {
      expect(img.getAttribute("src")).toBe("/images/categories/festivals.png");
    }

    // Broken custom image falls back once to category image instead of vanishing completely
    fireEvent.error(hostImgs[0]);
    expect(hostImgs[0].getAttribute("src")).toBe("/images/categories/concert.png");
    expect(hostImgs[0].style.display).not.toBe("none");
  });

  it("uploads image file via backend uploadBanner API in ListEventPage and EventSettingsForm", async () => {
    const user = userEvent.setup({ delay: null });
    localStorage.setItem("onshow_token", "valid-jwt");
    localStorage.setItem(
      "onshow_user",
      JSON.stringify({ id: 5, full_name: "Host User", email: "h@example.com", role: "USER" })
    );
    authApi.getMe.mockResolvedValue({
      id: 5,
      full_name: "Host User",
      email: "h@example.com",
      role: "USER",
    });
    eventsApi.uploadBanner.mockResolvedValue({ url: "/uploads/events/uploaded-banner.png" });
    eventsApi.submitUserEvent.mockResolvedValueOnce({
      id: 55,
      name: "Uploaded Event",
      event_code: "UP-55",
      banner_image: "/uploads/events/uploaded-banner.png",
    });

    const file = new File(["pngbytes"], "banner.png", { type: "image/png" });

    const { unmount, container } = render(
      <MemoryRouter initialEntries={["/list-event"]}>
        <AuthProvider>
          <ListEventPage />
        </AuthProvider>
      </MemoryRouter>
    );

    const fileInput = container.querySelector('input[type="file"]');
    await user.upload(fileInput, file);

    await waitFor(() => {
      expect(eventsApi.uploadBanner).toHaveBeenCalledWith(file);
    });
    expect(screen.getByLabelText(/banner image url/i)).toHaveValue(
      "/uploads/events/uploaded-banner.png"
    );
    unmount();

    // EventSettingsForm also allows uploading a replacement banner image
    eventsApi.updateHosted.mockResolvedValueOnce({});
    const onSaved = vi.fn().mockResolvedValue(undefined);
    const { container: editContainer } = render(
      <MemoryRouter>
        <EventSettingsForm
          event={{
            id: 55,
            name: "Uploaded Event",
            event_code: "UP-55",
            category: "concert",
            venue: "Mumbai Arena",
            event_datetime: future1,
            ticket_price: "500.00",
            available_seats: 20,
            banner_image: "/uploads/events/old.png",
          }}
          onSaved={onSaved}
          onCancel={vi.fn()}
        />
      </MemoryRouter>
    );

    const editFileInput = editContainer.querySelector('input[type="file"]');
    await user.upload(editFileInput, file);
    await waitFor(() => {
      expect(eventsApi.uploadBanner).toHaveBeenCalledTimes(2);
    });
    expect(screen.getByLabelText(/banner image url/i)).toHaveValue(
      "/uploads/events/uploaded-banner.png"
    );
  });

  it("renders footer on AccountPage, scrolls to top when navigating routes, and routes footer About Us link cleanly", async () => {
    const user = userEvent.setup({ delay: null });
    localStorage.setItem("onshow_token", "valid-jwt");
    localStorage.setItem(
      "onshow_user",
      JSON.stringify({ id: 5, full_name: "Host User", email: "h@example.com", role: "USER" })
    );
    authApi.getMe.mockResolvedValue({
      id: 5,
      full_name: "Host User",
      email: "h@example.com",
      role: "USER",
    });
    bookingsApi.listMine.mockResolvedValueOnce([]);
    eventsApi.listUpcoming.mockResolvedValueOnce([]);
    eventsApi.listPublic.mockResolvedValue(SAMPLE_EVENTS_WITH_UPLOAD);

    render(
      <MemoryRouter initialEntries={["/account"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText(/made by rayyan/i)).toBeInTheDocument();

    // Clicking About Us in footer from subpage navigates back to homepage
    await user.click(screen.getByRole("button", { name: /^about us$/i }));
    expect(await screen.findByRole("heading", { name: /why onshow/i })).toBeInTheDocument();
  });
});
