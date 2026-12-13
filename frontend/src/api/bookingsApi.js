import axiosClient from "./axiosClient";

export const bookingsApi = {
  bookTickets: async (eventId, tickets) => {
    const { data } = await axiosClient.post(`/api/events/${eventId}/book`, { tickets });
    return data;
  },
  listMine: async () => {
    const { data } = await axiosClient.get("/api/bookings/me");
    return data;
  },
  cancel: async (bookingId) => {
    const { data } = await axiosClient.post(`/api/bookings/${bookingId}/cancel`);
    return data;
  },
  downloadPdf: async (bookingId, bookingReference) => {
    const response = await axiosClient.get(`/api/bookings/${bookingId}/ticket.pdf`, {
      responseType: "blob",
    });
    const blob = new Blob([response.data], { type: "application/pdf" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `OnShow-Ticket-${bookingReference || bookingId}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};
