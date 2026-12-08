// src/utils/formUtils.ts
// Utilitários compartilhados pelos formulários (Cultivar, Plantio, ...).

/** "05052025" → "05/05/2025" (máscara DD/MM/AAAA enquanto digita). */
export const maskDate = (text: string): string => {
  const digits = text.replace(/\D/g, "").slice(0, 8);
  if (digits.length > 4) return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
  if (digits.length > 2) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return digits;
};

/** `true` somente se o texto for uma data de calendário REAL (rejeita 31/02/2025, 45/13/2025). */
export const isValidBrDate = (text: string): boolean => {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (!m) return false;
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  if (year < 1900 || year > 2200 || month < 1 || month > 12) return false;
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
};

/**
 * "05/05/2025" → "2025-05-05T00:00:00.000Z" (meia-noite UTC, igual ao que o app já enviava).
 * Retorna `null` se vazio ou inválido — nunca lança RangeError.
 */
export const brDateToISO = (text: string): string | null => {
  if (!isValidBrDate(text)) return null;
  const [day, month, year] = text.split("/").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toISOString();
};

/** "2025-05-05T00:00:00.000Z" → "05/05/2025" (lê em UTC para não voltar um dia no fuso do Brasil). */
export const isoToBrDate = (iso?: string | null): string => {
  if (!iso) return "";
  const date = new Date(iso);
  if (isNaN(date.getTime())) return "";
  const day = String(date.getUTCDate()).padStart(2, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${day}/${month}/${date.getUTCFullYear()}`;
};

/** Compara duas datas DD/MM/AAAA válidas: negativo se a < b. `NaN` se alguma for inválida. */
export const compareBrDates = (a: string, b: string): number => {
  const ia = brDateToISO(a);
  const ib = brDateToISO(b);
  if (!ia || !ib) return NaN;
  return new Date(ia).getTime() - new Date(ib).getTime();
};

/**
 * Converte texto digitado em número (aceita vírgula decimal).
 * - vazio            → `undefined` (campo não preenchido)
 * - texto inválido   → `NaN`       (o formulário deve acusar erro)
 * - "0" / "0,0"      → `0`         (valor válido; não é tratado como vazio)
 */
export const parseNumber = (text: string | undefined | null): number | undefined => {
  let t = (text ?? "").trim();
  // "1.234,5" → "1234.5" (pontos só são milhar quando há vírgula decimal); "6.5" fica como está.
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  if (t === "") return undefined;
  if (!/^-?\d*\.?\d+$/.test(t)) return NaN;
  return parseFloat(t);
};

export const isBlank = (text: string | undefined | null): boolean => (text ?? "").trim() === "";

export type NumberRule = {
  /** Usado na mensagem "Informe {label}." de campo obrigatório. */
  label: string;
  required?: boolean;
  min?: number;
  max?: number;
  /** `true` → o valor precisa ser MAIOR que `min` (e não apenas ≥). */
  exclusiveMin?: boolean;
  integer?: boolean;
};

/** Valida um campo numérico digitado. Retorna a mensagem de erro ou `undefined` se estiver ok. */
export const validateNumber = (text: string, rule: NumberRule): string | undefined => {
  if (isBlank(text)) return rule.required ? `Informe ${rule.label}.` : undefined;
  const n = parseNumber(text);
  if (n === undefined || Number.isNaN(n)) return "Número inválido.";
  if (rule.integer && !Number.isInteger(n)) return "Use um número inteiro.";
  if (rule.min !== undefined && (rule.exclusiveMin ? n <= rule.min : n < rule.min)) {
    return rule.exclusiveMin ? `Deve ser maior que ${rule.min}.` : `Mínimo: ${rule.min}.`;
  }
  if (rule.max !== undefined && n > rule.max) return `Máximo: ${rule.max}.`;
  return undefined;
};

/** Número → texto de input ("6.5" → "6,5"); `null`/`undefined` → "". Preserva 0. */
export const numberToInput = (value: number | string | null | undefined): string => {
  if (value === null || value === undefined || value === "") return "";
  return String(value).replace(".", ",");
};

/** Descarta o campo vazio e devolve o número arredondado (para colunas Int do Prisma). */
export const toInt = (value: number | undefined): number | undefined =>
  value === undefined || Number.isNaN(value) ? undefined : Math.round(value);
