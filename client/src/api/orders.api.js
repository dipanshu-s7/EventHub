import api from "./axios";

export const ordersApi = {
  createOrder: async ({ eventId, tierId, quantity }) => {
    const { data } = await api.post("/orders", { eventId, tierId, quantity });
    return data;
  },

  verifyPayment: async ({
    orderId,
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
  }) => {
    const { data } = await api.post("/orders/verify", {
      orderId,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    });
    return data;
  },

  cancelHold: async (orderId) => {
    const { data } = await api.post(`/orders/${orderId}/cancel-hold`);
    return data;
  },

  getMyOrders: async () => {
    const { data } = await api.get("/orders/my");
    return data;
  },
};
