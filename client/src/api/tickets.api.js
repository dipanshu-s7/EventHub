import api from "./axios";

export const ticketsApi = {
  getMyTickets: async (upcoming) => {
    const params = upcoming !== undefined ? { upcoming: String(upcoming) } : {};
    const { data } = await api.get("/tickets/my", { params });
    return data;
  },

  getTicketById: async (ticketId) => {
    const { data } = await api.get(`/tickets/${ticketId}`);
    return data;
  },

  getEventAttendees: async (eventId, { search = "", status = "all", tierId = "" } = {}) => {
    const params = {
      ...(search ? { search } : {}),
      ...(status ? { status } : {}),
      ...(tierId ? { tierId } : {}),
    };
    const { data } = await api.get(`/tickets/event/${eventId}/attendees`, { params });
    return data;
  },

  checkIn: async ({ eventId, ticketCode, qrToken }) => {
    const { data } = await api.post("/tickets/check-in", {
      eventId,
      ...(ticketCode ? { ticketCode } : {}),
      ...(qrToken ? { qrToken } : {}),
    });
    return data;
  },
};
