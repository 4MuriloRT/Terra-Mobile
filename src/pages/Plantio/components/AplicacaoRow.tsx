// src/pages/Plantio/components/AplicacaoRow.tsx
// Linha compacta de uma aplicação (insumo) dentro de uma operação da timeline.

import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Aplicacao } from "../../../screens/Types";
import { palette, radius } from "../../../theme/tokens";
import {
  TIPO_APLICACAO_META,
  UNIDADE_DOSE_LABEL,
  UNIDADE_TOTAL_LABEL,
  formatCurrency,
  formatDate,
  formatDecimal,
} from "../plantioUtils";

type Props = { aplicacao: Aplicacao };

export default function AplicacaoRow({ aplicacao }: Props) {
  const tipo = TIPO_APLICACAO_META[aplicacao.tipo] ?? TIPO_APLICACAO_META.DEFENSIVO;
  const nome =
    aplicacao.nomeProduto ||
    aplicacao.produtoEstoque?.nome ||
    (aplicacao.idProdutosEstoque ? `Produto do estoque #${aplicacao.idProdutosEstoque}` : "Produto não informado");

  return (
    <View style={styles.row}>
      <View style={styles.top}>
        <Text style={styles.nome} numberOfLines={1}>
          {nome}
        </Text>
        <View style={[styles.badge, { backgroundColor: tipo.bg }]}>
          <Text style={[styles.badgeText, { color: tipo.color }]}>{tipo.label.toUpperCase()}</Text>
        </View>
      </View>

      <View style={styles.metrics}>
        <Metric
          icon="speedometer-outline"
          label="Dose"
          value={`${formatDecimal(aplicacao.dosePorHa, 3)} ${UNIDADE_DOSE_LABEL[aplicacao.unidadeDose] ?? ""}`}
        />
        <Metric
          icon="cube-outline"
          label="Total"
          value={
            aplicacao.quantidadeTotal != null
              ? `${formatDecimal(aplicacao.quantidadeTotal, 2)} ${UNIDADE_TOTAL_LABEL[aplicacao.unidadeDose] ?? ""}`
              : "—"
          }
        />
        <Metric icon="cash-outline" label="Custo" value={formatCurrency(aplicacao.custoAplicacao)} />
      </View>

      <View style={styles.footer}>
        <Ionicons name="calendar-outline" size={12} color={palette.mutedForeground} />
        <Text style={styles.footerText}>{formatDate(aplicacao.dataAplicacao)}</Text>
        {aplicacao.observacao ? (
          <Text style={[styles.footerText, styles.obs]} numberOfLines={1}>
            · {aplicacao.observacao}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

function Metric({
  icon,
  label,
  value,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.metric}>
      <View style={styles.metricLabelRow}>
        <Ionicons name={icon} size={11} color={palette.mutedForeground} />
        <Text style={styles.metricLabel}>{label}</Text>
      </View>
      <Text style={styles.metricValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    backgroundColor: palette.background,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: palette.border,
    padding: 12,
  },
  top: { flexDirection: "row", alignItems: "center", gap: 8 },
  nome: { flex: 1, fontSize: 14, fontWeight: "700", color: palette.foreground },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.full },
  badgeText: { fontSize: 10, fontWeight: "700", letterSpacing: 0.3 },
  metrics: { flexDirection: "row", gap: 8, marginTop: 10 },
  metric: { flex: 1 },
  metricLabelRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  metricLabel: { fontSize: 11, color: palette.mutedForeground, fontWeight: "500" },
  metricValue: { fontSize: 13, color: palette.foreground, fontWeight: "600", marginTop: 2 },
  footer: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 10 },
  footerText: { fontSize: 12, color: palette.mutedForeground },
  obs: { flex: 1 },
});

