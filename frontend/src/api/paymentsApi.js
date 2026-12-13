import axiosClient from "./axiosClient";

export const paymentsApi = {
  initiateDemo: async (eventId, tickets) => {
    const { data } = await axiosClient.post("/api/payments/demo/initiate", {
      event_id: eventId,
      tickets,
    });
    return data;
  },
  getDemo: async (transactionId) => {
    const { data } = await axiosClient.get(`/api/payments/demo/${transactionId}`);
    return data;
  },
  confirmDemo: async (
    transactionId,
    { paymentMethod, idempotencyKey = null, simulateFailure = false }
  ) => {
    const { data } = await axiosClient.post(`/api/payments/demo/${transactionId}/confirm`, {
      payment_method: paymentMethod,
      idempotency_key: idempotencyKey,
      simulate_failure: simulateFailure,
    });
    return data;
  },
};
