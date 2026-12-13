import axiosClient from "./axiosClient";

export const seatsApi = {
  getPublicMap: async (eventId) => {
    const { data } = await axiosClient.get(`/api/public/events/${eventId}/seats`);
    return data;
  },
  getMap: async (eventId) => {
    const { data } = await axiosClient.get(`/api/events/${eventId}/seats`);
    return data;
  },
  reserve: async (eventId, seatIds) => {
    const { data } = await axiosClient.post(`/api/events/${eventId}/seats/reserve`, {
      seat_ids: seatIds,
    });
    return data;
  },
  release: async (eventId) => {
    const { data } = await axiosClient.delete(`/api/events/${eventId}/seats/reserve`);
    return data;
  },
};
