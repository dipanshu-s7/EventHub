import api from "./axios";

const buildOrganizerFormData = ({ orgName, bio, website, socials, logoFile }) => {
  const formData = new FormData();
  if (orgName !== undefined) formData.append("orgName", orgName);
  if (bio !== undefined) formData.append("bio", bio);
  if (website !== undefined) formData.append("website", website);
  if (socials !== undefined) formData.append("socials", JSON.stringify(socials));
  if (logoFile) formData.append("logo", logoFile);
  return formData;
};

export const organizersApi = {
  listPublic: async (params = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, value]) => value !== "" && value !== undefined && value !== null)
    );
    const { data } = await api.get("/organizers", { params: cleanParams });
    return data;
  },

  apply: async ({ orgName, bio, website, socials, logoFile }) => {
    const formData = buildOrganizerFormData({ orgName, bio, website, socials, logoFile });
    const { data } = await api.post("/organizers/apply", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },

  updateProfile: async ({ orgName, bio, website, socials, logoFile }) => {
    const formData = buildOrganizerFormData({ orgName, bio, website, socials, logoFile });
    const { data } = await api.put("/organizers/profile", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },

  getPublicProfile: async (slugOrId) => {
    const { data } = await api.get(`/organizers/${encodeURIComponent(slugOrId)}`);
    return data;
  },

  toggleFollow: async (organizerId) => {
    const { data } = await api.post(`/organizers/${organizerId}/follow`);
    return data;
  },

  getMyFollowing: async () => {
    const { data } = await api.get("/organizers/me/following");
    return data;
  },
};
