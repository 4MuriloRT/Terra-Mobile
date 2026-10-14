// src/pages/Fazendas/farmUtils.ts
// Utilitários do módulo de fazendas: máscaras, formatação, validação e geocodificação.

import * as Location from "expo-location";

// ─── Opções ───────────────────────────────────────────────────────────────────

export const UFS = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA",
  "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
] as const;

export const SOLOS = ["Latossolo", "Argiloso", "Arenoso", "Misto", "Humífero", "Siltoso"] as const;
export const CULTIVOS = ["Soja", "Milho", "Café", "Feijão", "Arroz", "Algodão", "Cana"] as const;
export const OUTRO = "Outro";

const ESTADOS: Record<string, string> = {
  acre: "AC", alagoas: "AL", amapa: "AP", amazonas: "AM", bahia: "BA", ceara: "CE",
  "distrito federal": "DF", "espirito santo": "ES", goias: "GO", maranhao: "MA",
  "mato grosso": "MT", "mato grosso do sul": "MS", "minas gerais": "MG", para: "PA",
  paraiba: "PB", parana: "PR", pernambuco: "PE", piaui: "PI", "rio de janeiro": "RJ",
  "rio grande do norte": "RN", "rio grande do sul": "RS", rondonia: "RO", roraima: "RR",
  "santa catarina": "SC", "sao paulo": "SP", sergipe: "SE", tocantins: "TO",
};

const normalize = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** Converte "Mato Grosso", "State of São Paulo" ou "SP" em sigla de UF. */
export const toUf = (region?: string | null): string => {
  if (!region) return "";
  const up = region.trim().toUpperCase();
  if ((UFS as readonly string[]).includes(up)) return up;
  const n = normalize(region).replace(/^(state of|estado de|estado do|estado da)\s+/, "");
  return ESTADOS[n] || "";
};

// ─── Máscaras e formatação ───────────────────────────────────────────────────

export const onlyDigits = (v: string) => v.replace(/\D/g, "");

export const maskCnpj = (v: string) =>
  onlyDigits(v)
    .slice(0, 14)
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2");

export const formatCnpj = (cnpj?: string | null) => {
  const d = onlyDigits(cnpj || "");
  return d.length === 14 ? maskCnpj(d) : d || "";
};

/** Formata número no padrão pt-BR (1.248,5) sem depender de Intl. */
export const formatNumber = (value: number, maxDecimals = 2): string => {
  if (!isFinite(value)) return "0";
  const fixed = value.toFixed(maxDecimals).replace(/\.?0+$/, "");
  const [int, dec] = fixed.split(".");
  const sign = int.startsWith("-") ? "-" : "";
  const digits = sign ? int.slice(1) : int;
  const withDots = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return sign + withDots + (dec ? "," + dec : "");
};

export const formatCoord = (value: number, decimals = 4) =>
  isFinite(value) ? value.toFixed(decimals).replace(".", ",") : "";

/** "-12,5483" | "-12.5483" → -12.5483 ; vazio/inválido → NaN */
export const parseDecimal = (v: string): number => {
  const t = v.trim().replace(",", ".");
  if (!t || !/^-?\d*\.?\d+$/.test(t)) return NaN;
  return parseFloat(t);
};

/** Mantém apenas caracteres válidos para decimal com sinal. */
export const sanitizeDecimalInput = (v: string, allowNegative = true) => {
  let s = v.replace(/[^\d,.-]/g, "").replace(".", ",");
  s = allowNegative ? s.replace(/(?!^)-/g, "") : s.replace(/-/g, "");
  const firstComma = s.indexOf(",");
  if (firstComma >= 0) s = s.slice(0, firstComma + 1) + s.slice(firstComma + 1).replace(/,/g, "");
  return s;
};

export const isValidLatitude = (n: number) => isFinite(n) && n >= -90 && n <= 90;
export const isValidLongitude = (n: number) => isFinite(n) && n >= -180 && n <= 180;

// ─── Geocodificação (expo-location; não exige chave de API) ──────────────────

export type PlaceInfo = { municipio: string; uf: string };

export async function reverseGeocode(latitude: number, longitude: number): Promise<PlaceInfo | null> {
  try {
    const results = await Location.reverseGeocodeAsync({ latitude, longitude });
    const r = results?.[0];
    if (!r) return null;
    const municipio = (r.city || r.subregion || r.district || "").trim();
    const uf = toUf(r.region);
    if (!municipio && !uf) return null;
    return { municipio, uf };
  } catch {
    return null;
  }
}

export async function geocodeAddress(query: string) {
  const q = query.trim();
  if (!q) return null;
  const withCountry = /brasil|brazil/i.test(q) ? q : `${q}, Brasil`;
  const results = await Location.geocodeAsync(withCountry);
  const r = results?.[0];
  return r ? { latitude: r.latitude, longitude: r.longitude } : null;
}

export type CurrentPositionResult =
  | { ok: true; latitude: number; longitude: number }
  | { ok: false; reason: "denied" | "disabled" | "error"; message: string };

export async function getCurrentPosition(): Promise<CurrentPositionResult> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      return {
        ok: false,
        reason: "denied",
        message: "Permita o acesso à localização nas configurações do aparelho para usar o GPS.",
      };
    }
    const enabled = await Location.hasServicesEnabledAsync();
    if (!enabled) {
      return { ok: false, reason: "disabled", message: "Ative a localização (GPS) do aparelho e tente novamente." };
    }
    const pos =
      (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).catch(() => null)) ||
      (await Location.getLastKnownPositionAsync());
    if (!pos) return { ok: false, reason: "error", message: "Não foi possível obter sua localização agora." };
    return { ok: true, latitude: pos.coords.latitude, longitude: pos.coords.longitude };
  } catch {
    return { ok: false, reason: "error", message: "Não foi possível obter sua localização agora." };
  }
}

// ─── Mapas externos ──────────────────────────────────────────────────────────

export const externalMapUrl = (lat: number, lng: number) =>
  `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
