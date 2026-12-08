// src/components/FormFields.tsx
// Blocos reutilizáveis de formulário, no mesmo visual dos formulários atuais
// (fundo escuro, inputs brancos, CustomPicker). Usados por Cultivar e Plantio.

import React from "react";
import {
  View,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "./Colors";
import { CustomPicker } from "./CustomPicker";

const ERROR_ON_DARK = "#ff8a80"; // vermelho legível sobre o fundo #1E322D

// ─── Layout ──────────────────────────────────────────────────────────────────

export const FormSection = ({ title, hint }: { title: string; hint?: string }) => (
  <View>
    <Text style={styles.sectionTitle}>{title}</Text>
    {hint ? <Text style={styles.sectionHint}>{hint}</Text> : null}
  </View>
);

export const FormRow = ({ children }: { children: React.ReactNode }) => (
  <View style={styles.row}>{children}</View>
);

export const FormColumn = ({ children, flex = 1 }: { children: React.ReactNode; flex?: number }) => (
  <View style={[styles.column, { flex }]}>{children}</View>
);

// ─── Campo com rótulo / erro ─────────────────────────────────────────────────

export const FieldError = ({ message }: { message?: string }) =>
  message ? (
    <View style={styles.errorRow} accessibilityLiveRegion="polite">
      <Ionicons name="alert-circle" size={13} color={ERROR_ON_DARK} />
      <Text style={styles.errorText}>{message}</Text>
    </View>
  ) : null;

type FieldProps = {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
};

export const FormField = ({ label, required, error, hint, children }: FieldProps) => (
  <View>
    <Text style={styles.inputLabel}>
      {label}
      {required ? <Text style={styles.required}> *</Text> : null}
    </Text>
    {children}
    {hint && !error ? <Text style={styles.hint}>{hint}</Text> : null}
    <FieldError message={error} />
  </View>
);

// ─── Input de texto ──────────────────────────────────────────────────────────

type FormInputProps = TextInputProps & {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
};

export const FormInput = ({ label, required, error, hint, style, ...rest }: FormInputProps) => (
  <FormField label={label} required={required} error={error} hint={hint}>
    <TextInput
      placeholderTextColor="#9aa59a"
      {...rest}
      style={[styles.input, !!error && styles.inputError, style]}
    />
  </FormField>
);

// ─── Select (relacionamentos) ────────────────────────────────────────────────

export type SelectOption = { label: string; value: string };

type SelectFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  required?: boolean;
  error?: string;
  hint?: string;
  placeholder?: string;
  loading?: boolean;
  disabled?: boolean;
  /** Mostra "Limpar seleção" quando há valor (campos opcionais). */
  allowClear?: boolean;
  clearLabel?: string;
  /** Texto exibido quando não há nenhuma opção (e não está carregando). */
  emptyMessage?: string;
  /** Ação ao lado da mensagem de vazio (ex.: "Cadastrar fornecedor"). */
  actionLabel?: string;
  onAction?: () => void;
};

export const SelectField = ({
  label,
  value,
  onChange,
  options,
  required,
  error,
  hint,
  placeholder = "Selecione...",
  loading,
  disabled,
  allowClear,
  clearLabel = "Limpar seleção",
  emptyMessage = "Nenhuma opção disponível.",
  actionLabel,
  onAction,
}: SelectFieldProps) => {
  const isEmpty = !loading && options.length === 0;

  return (
    <FormField label={label} required={required} error={error} hint={hint}>
      {loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="small" color={colors.secondary} />
          <Text style={styles.loadingText}>Carregando...</Text>
        </View>
      ) : isEmpty ? (
        <View style={[styles.emptyBox, !!error && styles.emptyBoxError]}>
          <Text style={styles.emptyText}>{emptyMessage}</Text>
          {actionLabel && onAction ? (
            <TouchableOpacity onPress={onAction} style={styles.emptyAction} activeOpacity={0.8}>
              <Ionicons name="add-circle-outline" size={16} color={colors.accent} />
              <Text style={styles.emptyActionText}>{actionLabel}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : (
        <>
          <CustomPicker
            selectedValue={value}
            onValueChange={onChange}
            options={options}
            placeholder={placeholder}
            disabled={disabled}
            hasError={!!error}
          />
          {allowClear && value ? (
            <TouchableOpacity onPress={() => onChange("")} style={styles.clearBtn}>
              <Text style={styles.clearText}>{clearLabel}</Text>
            </TouchableOpacity>
          ) : null}
          {actionLabel && onAction ? (
            <TouchableOpacity onPress={onAction} style={styles.inlineAction} activeOpacity={0.8}>
              <Ionicons name="add-circle-outline" size={15} color={colors.accent} />
              <Text style={styles.emptyActionText}>{actionLabel}</Text>
            </TouchableOpacity>
          ) : null}
        </>
      )}
    </FormField>
  );
};

// ─── Seletor segmentado (ex.: Nenhuma / Existente / Nova) ────────────────────

export const SegmentedField = <T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: { label: string; value: T }[];
}) => (
  <FormField label={label}>
    <View style={styles.segmented}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <TouchableOpacity
            key={opt.value}
            style={[styles.segment, active && styles.segmentActive]}
            onPress={() => onChange(opt.value)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
          >
            <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{opt.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  </FormField>
);

// ─── Campo somente leitura (valores calculados) ──────────────────────────────

export const ReadOnlyField = ({ label, value, hint }: { label: string; value: string; hint?: string }) => (
  <FormField label={label} hint={hint}>
    <View style={styles.readOnly}>
      <Text style={styles.readOnlyText}>{value}</Text>
    </View>
  </FormField>
);

const styles = StyleSheet.create({
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: colors.white,
    marginTop: 25,
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.secondary,
    paddingBottom: 5,
  },
  sectionHint: { color: "rgba(255,255,255,0.6)", fontSize: 12, marginBottom: 4 },
  row: { flexDirection: "row", marginHorizontal: -5, alignItems: "flex-start" },
  column: { flex: 1, marginHorizontal: 5 },
  inputLabel: { fontSize: 14, color: "rgba(255,255,255,0.8)", marginBottom: 8, marginTop: 10 },
  required: { color: ERROR_ON_DARK, fontWeight: "bold" },
  input: {
    backgroundColor: colors.white,
    borderRadius: 8,
    paddingHorizontal: 15,
    height: 50,
    fontSize: 16,
    color: colors.textPrimary,
  },
  inputError: { borderWidth: 2, borderColor: colors.danger },
  hint: { color: "rgba(255,255,255,0.55)", fontSize: 12, marginTop: 6 },
  errorRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6 },
  errorText: { color: ERROR_ON_DARK, fontSize: 12, flex: 1 },
  loadingBox: {
    height: 50,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.08)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  loadingText: { color: "rgba(255,255,255,0.7)", fontSize: 14 },
  emptyBox: {
    borderRadius: 8,
    padding: 12,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "rgba(255,255,255,0.25)",
  },
  emptyBoxError: { borderColor: colors.danger },
  emptyText: { color: "rgba(255,255,255,0.75)", fontSize: 13 },
  emptyAction: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8 },
  inlineAction: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8 },
  emptyActionText: { color: colors.accent, fontSize: 13, fontWeight: "bold" },
  clearBtn: { alignSelf: "flex-start", marginTop: 8 },
  clearText: { color: "rgba(255,255,255,0.7)", fontSize: 12, textDecorationLine: "underline" },
  segmented: {
    flexDirection: "row",
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 8,
    padding: 3,
    gap: 3,
  },
  segment: { flex: 1, height: 40, borderRadius: 6, alignItems: "center", justifyContent: "center" },
  segmentActive: { backgroundColor: colors.secondary },
  segmentText: { color: "rgba(255,255,255,0.75)", fontSize: 14, fontWeight: "600" },
  segmentTextActive: { color: colors.white },
  readOnly: {
    height: 50,
    borderRadius: 8,
    paddingHorizontal: 15,
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  readOnlyText: { color: colors.white, fontSize: 16, fontWeight: "bold" },
});

