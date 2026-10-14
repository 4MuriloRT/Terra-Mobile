// src/theme/tokens.ts
// Tokens de design (tema do projeto Sleek "Terra Manager - Fazendas").
// Todas as telas novas devem ler cores, raios, fontes e sombras daqui.

import { Platform, ViewStyle } from "react-native";

export const palette = {
  background: "#f4f6f4",
  foreground: "#1d2a1b",
  primary: "#4b7940",
  primaryForeground: "#ffffff",
  primarySoft: "rgba(75,121,64,0.10)", // primary/10
  secondary: "#e4ebe2",
  secondaryForeground: "#263c20",
  muted: "#ecefeb",
  mutedForeground: "#6b7567",
  accent: "#d4a373",
  accentForeground: "#263c20",
  accentSoft: "rgba(212,163,115,0.15)", // accent/15
  accentHalo: "rgba(212,163,115,0.5)", // accent/50
  accentText: "#8a6a43",
  destructive: "#b4473d",
  destructiveForeground: "#ffffff",
  destructiveSoft: "rgba(180,71,61,0.05)",
  destructiveBorder: "rgba(180,71,61,0.30)",
  card: "#ffffff",
  border: "#e1e7df",
  input: "#ecefeb",
  ring: "#4b7940",
  hero: "#263c20", // cabeçalhos verde-floresta
  white: "#ffffff",
  whiteOverlay10: "rgba(255,255,255,0.10)",
  whiteOverlay60: "rgba(255,255,255,0.60)",
  whiteOverlay70: "rgba(255,255,255,0.70)",
  whiteOverlay80: "rgba(255,255,255,0.80)",
  whiteOverlay95: "rgba(255,255,255,0.95)",
  black40: "rgba(0,0,0,0.40)",
} as const;

export const radius = {
  xs: 8,
  sm: 12,
  md: 14,
  lg: 16,
  xl: 20,
  "2xl": 24,
  "3xl": 32,
  "4xl": 40,
  card: 16,
  control: 12,
  hero: 28, // rounded-b-[28px]
  full: 999,
} as const;

// Inter (font-normal 400, font-medium 500, font-semibold 600, font-bold 700)
export const fonts = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
} as const;

export const spacing = {
  screen: 20, // px-5
} as const;

/** Sombra difusa esverdeada usada nos cards: 0 6px 20px rgba(38,60,32,0.07) */
export const shadowCard: ViewStyle = Platform.select({
  ios: {
    shadowColor: "#263c20",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.07,
    shadowRadius: 10,
  },
  default: { elevation: 3, shadowColor: "#263c20" },
}) as ViewStyle;

/** Sombra suave: 0 4px 16px rgba(38,60,32,0.06) */
export const shadowSoft: ViewStyle = Platform.select({
  ios: {
    shadowColor: "#263c20",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  default: { elevation: 2, shadowColor: "#263c20" },
}) as ViewStyle;

/** shadow-md / shadow-lg do Tailwind */
export const shadowRaised: ViewStyle = Platform.select({
  ios: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
  },
  default: { elevation: 6, shadowColor: "#000" },
}) as ViewStyle;

/** Sombra da bottom sheet: 0 -8px 30px rgba(38,60,32,0.15) */
export const shadowSheet: ViewStyle = Platform.select({
  ios: {
    shadowColor: "#263c20",
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.15,
    shadowRadius: 15,
  },
  default: { elevation: 16, shadowColor: "#263c20" },
}) as ViewStyle;
