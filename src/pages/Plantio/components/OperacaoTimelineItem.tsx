// src/pages/Plantio/components/OperacaoTimelineItem.tsx
// Nó da timeline de operações. Operações de defensivo/fertilizante são
// expansíveis e exibem as aplicações (nível 3 da hierarquia).

import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Aplicacao, OperacaoPlantio } from "../../../screens/Types";
import { palette, radius, shadowCard } from "../../../theme/tokens";
import {
  ETAPA_META,
  etapaAceitaAplicacao,
  formatCurrency,
  formatDecimal,
  formatPeriod,
} from "../plantioUtils";
import AplicacaoRow from "./AplicacaoRow";

type Props = {
  operacao: OperacaoPlantio;
  talhaoNome?: string;
  isFirst: boolean;
  isLast: boolean;
  expanded: boolean;
  aplicacoes?: Aplicacao[];
  loadingAplicacoes: boolean;
  aplicacoesError?: string | null;
  onToggle: () => void;
  onAddAplicacao: () => void;
  onRetryAplicacoes: () => void;
};

export default function OperacaoTimelineItem({
  operacao,
  talhaoNome,
  isFirst,
  isLast,
  expanded,
  aplicacoes,
  loadingAplicacoes,
  aplicacoesError,
  onToggle,
  onAddAplicacao,
  onRetryAplicacoes,
}: Props) {
  const meta = ETAPA_META[operacao.tipoEtapa] ?? ETAPA_META.OUTROS;
  const expansivel = etapaAceitaAplicacao(operacao.tipoEtapa);
  const totalAplicacoes = aplicacoes?.reduce((acc, a) => acc + (a.custoAplicacao ?? 0), 0) ?? 0;

  return (
    <View style={styles.row}>
      {/* ── Trilho da timeline ── */}
      <View style={styles.rail}>
        <View style={[styles.line, styles.lineTop, isFirst && styles.lineHidden]} />
        <View style={[styles.node, { backgroundColor: meta.bg, borderColor: meta.color }]}>
          <Ionicons name={meta.icon} size={18} color={meta.color} />
        </View>
        <View style={[styles.line, styles.lineBottom, isLast && styles.lineHidden]} />
      </View>

      {/* ── Card da operação ── */}
      <View style={styles.cardWrap}>
        <TouchableOpacity
          style={styles.card}
          activeOpacity={expansivel ? 0.85 : 1}
          disabled={!expansivel}
          onPress={onToggle}
          accessibilityRole={expansivel ? "button" : undefined}
          accessibilityState={expansivel ? { expanded } : undefined}
          accessibilityHint={expansivel ? "Mostra as aplicações de insumos desta operação" : undefined}
        >
          <View style={styles.cardHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{meta.label}</Text>
              <View style={styles.subRow}>
                <Ionicons name="calendar-outline" size={12} color={palette.mutedForeground} />
                <Text style={styles.sub}>{formatPeriod(operacao.dataInicio, operacao.dataFim)}</Text>
                <Text style={styles.sub}>·</Text>
                <Text style={styles.sub}>{formatDecimal(operacao.areaHa)} ha</Text>
              </View>
            </View>
            {expansivel && (
              <View style={styles.chevron}>
                <Ionicons
                  name={expanded ? "chevron-up" : "chevron-down"}
                  size={18}
                  color={palette.secondaryForeground}
                />
              </View>
            )}
          </View>

          <View style={styles.chips}>
            <View style={[styles.chip, styles.chipStrong]}>
              <Text style={styles.chipStrongText}>{formatCurrency(operacao.custoTotal)}</Text>
            </View>
            {operacao.custoPorHa != null && (
              <View style={styles.chip}>
                <Text style={styles.chipText}>{formatCurrency(operacao.custoPorHa)}/ha</Text>
              </View>
            )}
            {talhaoNome ? (
              <View style={styles.chip}>
                <Ionicons name="grid-outline" size={11} color={palette.secondaryForeground} />
                <Text style={styles.chipText}>{talhaoNome}</Text>
              </View>
            ) : null}
          </View>

          {operacao.observacao ? (
            <Text style={styles.obs} numberOfLines={expanded ? undefined : 2}>
              {operacao.observacao}
            </Text>
          ) : null}

          {expansivel && !expanded && (
            <Text style={styles.hint}>
              {aplicacoes
                ? `${aplicacoes.length} ${aplicacoes.length === 1 ? "aplicação" : "aplicações"} · toque para ver`
                : "Toque para ver as aplicações"}
            </Text>
          )}
        </TouchableOpacity>

        {/* ── Aplicações (nível 3) ── */}
        {expansivel && expanded && (
          <View style={styles.nested}>
            <View style={styles.nestedHeader}>
              <Text style={styles.nestedTitle}>Aplicações</Text>
              {aplicacoes && aplicacoes.length > 0 && (
                <Text style={styles.nestedTotal}>Total {formatCurrency(totalAplicacoes)}</Text>
              )}
            </View>

            {loadingAplicacoes ? (
              <ActivityIndicator color={palette.primary} style={{ marginVertical: 12 }} />
            ) : aplicacoesError ? (
              <TouchableOpacity style={styles.errorBox} onPress={onRetryAplicacoes}>
                <Ionicons name="alert-circle-outline" size={16} color={palette.destructive} />
                <Text style={styles.errorText}>{aplicacoesError} Toque para tentar novamente.</Text>
              </TouchableOpacity>
            ) : aplicacoes && aplicacoes.length > 0 ? (
              <View style={{ gap: 8 }}>
                {aplicacoes.map((a) => (
                  <AplicacaoRow key={a.id} aplicacao={a} />
                ))}
              </View>
            ) : (
              <Text style={styles.emptyNested}>Nenhum insumo registrado nesta operação.</Text>
            )}

            <TouchableOpacity style={styles.addAplicacao} onPress={onAddAplicacao} activeOpacity={0.8}>
              <Ionicons name="add" size={16} color={palette.primary} />
              <Text style={styles.addAplicacaoText}>Nova aplicação</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
}

const NODE = 38;

const styles = StyleSheet.create({
  row: { flexDirection: "row" },
  rail: { width: NODE, alignItems: "center" },
  line: { width: 2, backgroundColor: palette.border },
  lineTop: { height: 14 },
  lineBottom: { flex: 1 },
  lineHidden: { backgroundColor: "transparent" },
  node: {
    width: NODE,
    height: NODE,
    borderRadius: NODE / 2,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  cardWrap: { flex: 1, marginLeft: 12, paddingBottom: 14 },
  card: {
    backgroundColor: palette.card,
    borderRadius: radius.card,
    padding: 14,
    ...shadowCard,
  },
  cardHeader: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  title: { fontSize: 15, fontWeight: "700", color: palette.foreground },
  subRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 3, flexWrap: "wrap" },
  sub: { fontSize: 12, color: palette.mutedForeground },
  chevron: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: palette.secondary,
    alignItems: "center",
    justifyContent: "center",
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
    backgroundColor: palette.secondary,
  },
  chipText: { fontSize: 12, fontWeight: "600", color: palette.secondaryForeground },
  chipStrong: { backgroundColor: palette.accentSoft },
  chipStrongText: { fontSize: 12, fontWeight: "700", color: palette.accentText },
  obs: { fontSize: 13, color: palette.mutedForeground, marginTop: 10, lineHeight: 18 },
  hint: { fontSize: 12, color: palette.primary, fontWeight: "600", marginTop: 10 },
  nested: {
    marginTop: 8,
    marginLeft: 10,
    paddingLeft: 12,
    borderLeftWidth: 2,
    borderLeftColor: palette.secondary,
    gap: 8,
  },
  nestedHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  nestedTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: palette.mutedForeground,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  nestedTotal: { fontSize: 12, fontWeight: "700", color: palette.accentText },
  emptyNested: { fontSize: 13, color: palette.mutedForeground, fontStyle: "italic" },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    padding: 10,
    borderRadius: radius.control,
    backgroundColor: palette.destructiveSoft,
    borderWidth: 1,
    borderColor: palette.destructiveBorder,
  },
  errorText: { flex: 1, fontSize: 12, color: palette.destructive },
  addAplicacao: {
    height: 40,
    borderRadius: radius.control,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: palette.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  addAplicacaoText: { fontSize: 13, fontWeight: "700", color: palette.primary },
});

