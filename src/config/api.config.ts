// src/config/api.config.ts
// Resolve automaticamente o IP da máquina em desenvolvimento a partir do Metro/Expo Go,
// com fallback para EXPO_PUBLIC_API_BASE_URL (.env) e IP local atual.
import Constants from "expo-constants";

const FALLBACK_API_URL = "http://192.168.1.13:3000";
const API_PORT = 3000;

function resolveApiBaseUrl(): string {
  if (__DEV__) {
    const hostUri =
      Constants.expoConfig?.hostUri ??
      (Constants as any).manifest2?.extra?.expoGo?.debuggerHost ??
      (Constants as any).manifest?.debuggerHost;

    if (typeof hostUri === "string") {
      const host = hostUri.split(":")[0];
      const isIpv4 = /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
      if (isIpv4 || host === "localhost") {
        return `http://${host}:${API_PORT}`;
      }
    }
  }

  return process.env.EXPO_PUBLIC_API_BASE_URL || FALLBACK_API_URL;
}

export const API_BASE_URL = resolveApiBaseUrl();
