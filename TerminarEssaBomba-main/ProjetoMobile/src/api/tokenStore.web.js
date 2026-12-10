export default {
  getItem: async (key) => globalThis.localStorage.getItem(key),
  setItem: async (key, value) => globalThis.localStorage.setItem(key, value),
  deleteItem: async (key) => globalThis.localStorage.removeItem(key),
};
