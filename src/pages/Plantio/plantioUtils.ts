// src/pages/Plantio/plantioUtils.ts
// Rótulos, ícones, cores e formatadores do módulo Plantio → Operação → Aplicação.

import { Ionicons } from "@expo/vector-icons";
import {
  StatusPlantio,
  TipoAplicacao,
  TipoEtapaOperacao,
  UnidadeDose,
  ETAPAS_COM_APLICACAO,
} from "../../screens/Types";
import { palette } from "../../theme/tokens";

type IconName = keyof typeof Ionicons.glyphMap;

// ─── Status do plantio ───────────────────────────────────────────────────────

export const STATUS_ORDER: StatusPlantio[] = [
  "PLANEJADO",
  "EXECUTADO",
  "EM_MONITORAMENTO",
  "CONCLUIDO",
];

export const STATUS_META: Record<StatusPlantio, { label: string; color: string; bg: string }> = {
  PLANEJADO: { label: "Planejado", color: palette.mutedForeground, bg: palette.muted },
  EXECUTADO: { label: "Executado", color: palette.accentText, bg: palette.accentSoft },
  EM_MONITORAMENTO: { label: "Em monitoramento", color: "#2f6f8f", bg: "rgba(47,111,143,0.12)" },
  CONCLUIDO: { label: "Concluído", color: palette.primary, bg: palette.primarySoft },
};

// ─── Etapas da operação ──────────────────────────────────────────────────────

export const ETAPA_META: Record<
  TipoEtapaOperacao,
  { label: string; icon: IconName; color: string; bg: string }
> = {
  PREPARO_SOLO: { label: "Preparo de solo", icon: "construct-outline", color: "#8a6a43", bg: "rgba(138,106,67,0.14)" },
  SEMEADURA: { label: "Semeadura", icon: "leaf-outline", color: palette.primary, bg: palette.primarySoft },
  APLICACAO_DEFENSIVO: { label: "Aplicação de defensivo", icon: "flask-outline", color: palette.destructive, bg: "rgba(180,71,61,0.10)" },
  APLICACAO_FERTILIZANTE: { label: "Aplicação de fertilizante", icon: "nutrition-outline", color: "#6b8e23", bg: "rgba(107,142,35,0.14)" },
  IRRIGACAO: { label: "Irrigação", icon: "water-outline", color: "#2f6f8f", bg: "rgba(47,111,143,0.12)" },
  COLHEITA: { label: "Colheita", icon: "basket-outline", color: palette.accentText, bg: palette.accentSoft },
  OUTROS: { label: "Outros", icon: "ellipsis-horizontal", color: palette.mutedForeground, bg: palette.muted },
};

export const etapaAceitaAplicacao = (tipo: TipoEtapaOperacao) =>
  ETAPAS_COM_APLICACAO.includes(tipo);

/** Tipo de aplicação sugerido a partir da etapa (pré-seleção no formulário). */
export const tipoAplicacaoDaEtapa = (tipo: TipoEtapaOperacao): TipoAplicacao =>
  tipo === "APLICACAO_FERTILIZANTE" ? "FERTILIZANTE" : "DEFENSIVO";

// ─── Aplicação ───────────────────────────────────────────────────────────────

export const TIPO_APLICACAO_META: Record<TipoAplicacao, { label: string; color: string; bg: string }> = {
  DEFENSIVO: { label: "Defensivo", color: palette.destructive, bg: "rgba(180,71,61,0.10)" },
  FERTILIZANTE: { label: "Fertilizante", color: "#6b8e23", bg: "rgba(107,142,35,0.14)" },
};

/** "L_HA" → "L/ha" */
export const UNIDADE_DOSE_LABEL: Record<UnidadeDose, string> = {
  KG_HA: "kg/ha",
  G_HA: "g/ha",
  ML_HA: "mL/ha",
  L_HA: "L/ha",
  TON_HA: "t/ha",
};

/** Unidade da quantidade total (dose × área): "L_HA" → "L" */
export const UNIDADE_TOTAL_LABEL: Record<UnidadeDose, string> = {
  KG_HA: "kg",
  G_HA: "g",
  ML_HA: "mL",
  L_HA: "L",
  TON_HA: "t",
};

// ─── Formatadores (pt-BR, sem depender de Intl) ──────────────────────────────

const withThousands = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");

/** 12450 → "R$ 12.450,00" */
export const formatCurrency = (value?: number | null): string => {
  if (value === undefined || value === null || !isFinite(value)) return "—";
  const [int, dec] = Math.abs(value).toFixed(2).split(".");
  return `${value < 0 ? "-" : ""}R$ ${withThousands(int)},${dec}`;
};

/** 63.75 → "63,75" (até `maxDecimals` casas, sem zeros à direita) */
export const formatDecimal = (value?: number | null, maxDecimals = 2): string => {
  if (value === undefined || value === null || !isFinite(value)) return "—";
  const fixed = Math.abs(value).toFixed(maxDecimals).replace(/\.?0+$/, "");
  const [int, dec] = fixed.split(".");
  return `${value < 0 ? "-" : ""}${withThousands(int)}${dec ? "," + dec : ""}`;
};

/**
 * "2025-02-01T00:00:00.000Z" → "01/02/2025".
 * Lê só a parte da data para não "voltar um dia" no fuso de Brasília.
 */
export const formatDate = (iso?: string | null): string => {
  if (!iso) return "—";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return "—";
  return `${m[3]}/${m[2]}/${m[1]}`;
};

/** Período "01/02 – 02/02/2025" (ou só a data de início). */
export const formatPeriod = (inicio?: string | null, fim?: string | null): string => {
  if (!fim || formatDate(fim) === formatDate(inicio)) return formatDate(inicio);
  const a = formatDate(inicio);
  const b = formatDate(fim);
  return a.slice(6) === b.slice(6) ? `${a.slice(0, 5)} – ${b}` : `${a} – ${b}`;
};

/** Mensagem amigável para 403 do PlanoGuard. */
export const isPlanoError = (err: any) => err?.status === 403;

