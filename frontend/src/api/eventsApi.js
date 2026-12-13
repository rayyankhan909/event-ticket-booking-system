import axiosClient from "./axiosClient";

export const eventsApi = {
  listPublic: async (filters = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(filters).filter(([, v]) => v !== "" && v !== null && v !== undefined)
    );
    const { data } = await axiosClient.get("/api/public/events", { params: cleanParams });
    return data;
  },
  getPublicById: async (eventId) => {
    const { data } = await axiosClient.get(`/api/public/events/${eventId}`);
    return data;
  },
  listUpcoming: async () => {
    const { data } = await axiosClient.get("/api/events");
    return data;
  },
  search: async (filters = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(filters).filter(([, v]) => v !== "" && v !== null && v !== undefined)
    );
    const { data } = await axiosClient.get("/api/events/search", { params: cleanParams });
    return data;
  },
  getById: async (eventId) => {
    const { data } = await axiosClient.get(`/api/events/${eventId}`);
    return data;
  },
  create: async (payload) => {
    const { data } = await axiosClient.post("/api/events", payload);
    return data;
  },
  submitUserEvent: async (payload) => {
    const { data } = await axiosClient.post("/api/events/submit", payload);
    return data;
  },
  uploadBanner: async (file) => {
    const formData = new FormData();
    formData.append("file", file);
    const { data } = await axiosClient.post("/api/events/upload-banner", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },
  listHostedMine: async () => {
    const { data } = await axiosClient.get("/api/events/hosted/me");
    return data;
  },
  getHostedById: async (eventId) => {
    const { data } = await axiosClient.get(`/api/events/hosted/${eventId}`);
    return data;
  },
  updateHosted: async (eventId, payload) => {
    const { data } = await axiosClient.put(`/api/events/hosted/${eventId}`, payload);
    return data;
  },
  addHostedSeats: async (eventId, seats) => {
    const { data } = await axiosClient.post(`/api/events/hosted/${eventId}/add-seats`, { seats });
    return data;
  },
  removeHosted: async (eventId) => {
    await axiosClient.delete(`/api/events/hosted/${eventId}`);
  },
  update: async (eventId, payload) => {
    const { data } = await axiosClient.put(`/api/events/${eventId}`, payload);
    return data;
  },
  remove: async (eventId) => {
    await axiosClient.delete(`/api/events/${eventId}`);
  },
  addSeats: async (eventId, seats) => {
    const { data } = await axiosClient.post(`/api/events/${eventId}/add-seats`, { seats });
    return data;
  },
};
