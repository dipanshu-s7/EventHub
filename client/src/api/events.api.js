import api from "./axios";

export const EVENT_CATEGORIES = [
  "Technology",
  "Music",
  "Business",
  "Workshop",
  "Sports",
  "Arts",
  "Community",
  "Other",
];

const buildEventFormData = (payload, bannerFile) => {
  const formData = new FormData();
  if (payload.title !== undefined) formData.append("title", payload.title);
  if (payload.description !== undefined) formData.append("description", payload.description);
  if (payload.category !== undefined) formData.append("category", payload.category);
  if (payload.venueType !== undefined) formData.append("venueType", payload.venueType);
  if (payload.startDate !== undefined) formData.append("startDate", payload.startDate);
  if (payload.endDate !== undefined) formData.append("endDate", payload.endDate);
  if (payload.status !== undefined) formData.append("status", payload.status);
  if (payload.meetingLink !== undefined) formData.append("meetingLink", payload.meetingLink);
  if (payload.tags !== undefined) formData.append("tags", JSON.stringify(payload.tags));
  if (payload.location !== undefined) formData.append("location", JSON.stringify(payload.location));
  if (payload.ticketTiers !== undefined) {
    formData.append("ticketTiers", JSON.stringify(payload.ticketTiers));
  }
  if (bannerFile) {
    formData.append("banner", bannerFile);
  }
  return formData;
};

export const eventsApi = {
  listPublic: async (params = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, value]) => value !== "" && value !== undefined && value !== null)
    );
    const { data } = await api.get("/events", { params: cleanParams });
    return data;
  },

  getBySlugOrId: async (slugOrId) => {
    const { data } = await api.get(`/events/${encodeURIComponent(slugOrId)}`);
    return data;
  },

  listMyEvents: async (status = "all") => {
    const { data } = await api.get("/events/organizer/my", {
      params: { status },
    });
    return data;
  },

  create: async (payload, bannerFile) => {
    const formData = buildEventFormData(payload, bannerFile);
    const { data } = await api.post("/events", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },

  update: async (eventId, payload, bannerFile) => {
    const formData = buildEventFormData(payload, bannerFile);
    const { data } = await api.put(`/events/${eventId}`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },

  updateStatus: async (eventId, status) => {
    const { data } = await api.patch(`/events/${eventId}/status`, { status });
    return data;
  },

  remove: async (eventId) => {
    const { data } = await api.delete(`/events/${eventId}`);
    return data;
  },
};
