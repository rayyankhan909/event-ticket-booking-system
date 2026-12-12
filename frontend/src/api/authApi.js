import axiosClient from "./axiosClient";

export const authApi = {
  register: async (payload) => {
    const { data } = await axiosClient.post("/api/auth/register", payload);
    return data;
  },
  login: async (payload) => {
    const { data } = await axiosClient.post("/api/auth/login", payload);
    return data;
  },
  getMe: async () => {
    const { data } = await axiosClient.get("/api/auth/me");
    return data;
  },
};
