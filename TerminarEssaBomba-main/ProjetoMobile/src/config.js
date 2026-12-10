// O script npm start detecta o IP local do computador e define essa variável.
// EXPO_PUBLIC_API_URL pode sobrescrever o valor quando necessário.
export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || "http://localhost:3000/api/mobile";
