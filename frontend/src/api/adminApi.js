import axiosClient from "./axiosClient";

export const adminApi = {
  listAllEvents: async () => {
    const { data } = await axiosClient.get("/api/admin/events");
    return data;
  },
  listAllBookings: async () => {
    const { data } = await axiosClient.get("/api/admin/bookings");
    return data;
  },
};
