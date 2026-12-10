import { API_BASE_URL } from "../config";
import tokenStore from "./tokenStore";

const TOKEN_KEY = "reservoulabou.mobile.token";
const REQUEST_TIMEOUT_MS = 20000;

async function request(path, options = {}) {
  const token = await tokenStore.getItem(TOKEN_KEY);
  const headers = {
    Accept: "application/json",
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };
  if (token) headers.Authorization = "Bearer " + token;

  let response;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    response = await fetch(API_BASE_URL + path, {
      ...options,
      headers,
      signal: controller.signal,
    });
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error("A API em " + API_BASE_URL + " não respondeu em 20 segundos. Confirme se o backend está rodando e se o celular consegue acessar esse endereço. O --tunnel do Expo não cria túnel para a API.");
    }
    throw new Error("Sem conexão com a API em " + API_BASE_URL + ". Confira se o celular alcança esse IP e se o backend está rodando na porta correta.");
  } finally {
    clearTimeout(timeout);
  }

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && path !== "/auth/login" && path !== "/auth/register") {
      await tokenStore.deleteItem(TOKEN_KEY);
    }
    throw new Error(body.erro || body.error || "Falha ao comunicar com o servidor.");
  }
  return body;
}

async function createSession(path, credentials) {
  const result = await request(path, {
    method: "POST",
    body: JSON.stringify(credentials),
  });
  await tokenStore.setItem(TOKEN_KEY, result.token);
  return result.user;
}

export const api = {
  login: (credentials) => createSession("/auth/login", credentials),
  register: (credentials) => createSession("/auth/register", credentials),
  restoreSession: async () => {
    const token = await tokenStore.getItem(TOKEN_KEY);
    if (!token) return null;
    return (await request("/me")).user;
  },
  me: async () => (await request("/me")).user,
  dashboard: () => request("/dashboard"),
  laboratories: () => request("/laboratorios"),
  equipment: () => request("/equipamentos"),
  adminCreateLaboratory: (data) => request("/admin/laboratorios", { method: "POST", body: JSON.stringify(data) }),
  adminCreateEquipment: (data) => request("/admin/equipamentos", { method: "POST", body: JSON.stringify(data) }),
  adminAddEquipmentStock: (id, Quantidade) => request("/admin/equipamentos/" + id + "/estoque", { method: "POST", body: JSON.stringify({ Quantidade }) }),
  adminReports: () => request("/admin/relatorios"),
  adminUpdateLaboratory: (id, data) => request("/admin/laboratorios/" + id, { method: "PUT", body: JSON.stringify(data) }),
  adminDeleteLaboratory: (id) => request("/admin/laboratorios/" + id, { method: "DELETE" }),
  adminUpdateEquipment: (id, data) => request("/admin/equipamentos/" + id, { method: "PUT", body: JSON.stringify(data) }),
  adminDeleteEquipment: (id) => request("/admin/equipamentos/" + id, { method: "DELETE" }),
  reservations: () => request("/reservas"),
  reserveLaboratory: (data) => request("/reservas/laboratorios", { method: "POST", body: JSON.stringify(data) }),
  reserveComplete: (data) => request("/reservas/completas", { method: "POST", body: JSON.stringify(data) }),
  labSchedule: (idLab, data) => request("/reservas/laboratorios/horarios?IdLab=" + encodeURIComponent(idLab) + "&data=" + encodeURIComponent(data)),
  reserveEquipment: (data) => request("/reservas/equipamentos", { method: "POST", body: JSON.stringify(data) }),
  updateLaboratoryReservation: (id, data) => request("/reservas/laboratorios/" + id, { method: "PUT", body: JSON.stringify(data) }),
  updateEquipmentReservation: (id, data) => request("/reservas/equipamentos/" + id, { method: "PUT", body: JSON.stringify(data) }),
  cancelLaboratory: (id) => request("/reservas/laboratorios/" + id, { method: "DELETE" }),
  cancelEquipment: (id) => request("/reservas/equipamentos/" + id, { method: "DELETE" }),
  completeLaboratoryReservation: (id, Descricao) => request("/reservas/laboratorios/" + id + "/concluir", { method: "POST", body: JSON.stringify({ Descricao }) }),
  completeEquipmentReservation: (id, Descricao) => request("/reservas/equipamentos/" + id + "/concluir", { method: "POST", body: JSON.stringify({ Descricao }) }),
  logout: () => tokenStore.deleteItem(TOKEN_KEY),
};




