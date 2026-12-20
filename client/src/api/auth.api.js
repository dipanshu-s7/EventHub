import api from "./axios";

export const extractApiError = (error, fallback = "Something went wrong. Please try again.") => {
  const data = error?.response?.data;
  if (data?.errors && Array.isArray(data.errors) && data.errors.length > 0) {
    return data.errors[0].message || data.message || fallback;
  }
  return data?.message || error?.message || fallback;
};

export const authApi = {
  register: async (payload) => {
    const { data } = await api.post("/auth/register", payload);
    return data;
  },

  verifyOtp: async (payload) => {
    const { data } = await api.post("/auth/verify-otp", payload);
    return data;
  },

  resendOtp: async (payload) => {
    const { data } = await api.post("/auth/resend-otp", payload);
    return data;
  },

  login: async (payload) => {
    const { data } = await api.post("/auth/login", payload);
    return data;
  },

  forgotPassword: async (payload) => {
    const { data } = await api.post("/auth/forgot-password", payload);
    return data;
  },

  resetPassword: async (payload) => {
    const { data } = await api.post("/auth/reset-password", payload);
    return data;
  },

  getMe: async () => {
    const { data } = await api.get("/auth/me");
    return data;
  },
};
