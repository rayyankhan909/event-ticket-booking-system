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
};
