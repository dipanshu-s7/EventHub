import api from "./axios";

export const adminApi = {
  listOrganizers: async ({ status = "pending", search = "", page = 1, limit = 20 } = {}) => {
    const { data } = await api.get("/admin/organizers", {
      params: { status, search, page, limit },
    });
    return data;
  },

  reviewOrganizer: async (userId, { decision, rejectionReason = "" }) => {
    const { data } = await api.patch(`/admin/organizers/${userId}/review`, {
      decision,
      rejectionReason,
    });
    return data;
  },

  listEvents: async ({ status = "all", search = "", page = 1, limit = 20 } = {}) => {
    const { data } = await api.get("/admin/events", {
      params: { status, search, page, limit },
    });
    return data;
  },

  moderateEvent: async (eventId, { status, reason = "" }) => {
    const { data } = await api.patch(`/admin/events/${eventId}/moderate`, {
      status,
      reason,
    });
    return data;
  },
};
