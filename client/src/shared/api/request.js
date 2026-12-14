import api from "./client.js";

export const apiRequest = {
  get: async (path, signal) => (await api.get(path, { signal })).data,
  post: async (path, data) => (await api.post(path, data)).data,
  put: async (path, data) => (await api.put(path, data)).data,
  patch: async (path, data) => (await api.patch(path, data)).data,
  remove: async (path) => (await api.delete(path)).data,
};
