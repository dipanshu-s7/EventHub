import api from "./axios";

export const analyticsApi = {
  getOrganizerOverview: async (days = 30) => {
    const { data } = await api.get("/analytics/organizer/overview", {
      params: { days },
    });
    return data;
  },

  getOrganizerEventAnalytics: async (eventId) => {
    const { data } = await api.get(`/analytics/organizer/events/${eventId}`);
    return data;
  },

  getAdminOverview: async (days = 30) => {
    const { data } = await api.get("/analytics/admin/overview", {
      params: { days },
    });
    return data;
  },
};
