// src/pages/Talhoes/TalhoesScreen.tsx
import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute, RouteProp, useFocusEffect } from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RootStackParamList, Talhao, TalhaoResumo } from "../../screens/Types";
import { fetchTalhoesByFazenda, fetchTalhaoResumo, deleteTalhao } from "../../services/api";
import { localTalhoes } from "../../services/offlineStorage";
import { useNetworkStatus } from "../../hooks/useNetworkStatus";
import { palette, radius, shadowCard, shadowSoft } from "../../theme/tokens";
import { formatNumber } from "../Fazendas/farmUtils";

type NavigationProp = StackNavigationProp<RootStackParamList>;
type RouteType = RouteProp<RootStackParamList, "TalhoesScreen">;

export default function TalhoesScreen() {
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<RouteType>();
  const insets = useSafeAreaInsets();
  const { fazenda } = route.params;
  const { isOnline } = useNetworkStatus();

  const [talhoes, setTalhoes] = useState<Talhao[]>([]);
  const [resumo, setResumo] = useState<TalhaoResumo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadData = async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      if (isOnline) {
        const [talhoesRes, resumoRes] = await Promise.all([
          fetchTalhoesByFazenda(Number(fazenda.id)),
          fetchTalhaoResumo(Number(fazenda.id)).catch(() => null),
        ]);
        setTalhoes(talhoesRes.data || []);
        if (resumoRes) setResumo(resumoRes);
        await localTalhoes.upsertMany(talhoesRes.data || []);
      } else {
        const cached = await localTalhoes.getByFazenda(Number(fazenda.id));
        setTalhoes(cached || []);
      }
    } catch (error: any) {
      if (error?.status === 403) {
        Alert.alert(
          "Recurso Premium",
          "A gestão de talhões requer um plano Premium. Contate o suporte para atualizar seu plano."
        );
      } else {
        Alert.alert("Erro", error?.message || "Não foi possível carregar os talhões.");
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [fazenda.id, isOnline])
  );

  const handleDelete = (talhao: Talhao) => {
    Alert.alert(
      "Excluir Talhão",
      `Deseja realmente excluir permanentemente o talhão "${talhao.nome}"?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Excluir",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteTalhao(talhao.id);
              await localTalhoes.remove(talhao.id);
              setTalhoes((prev) => prev.filter((t) => t.id !== talhao.id));
              Alert.alert("Sucesso", "Talhão excluído com sucesso.");
            } catch (err: any) {
              Alert.alert("Erro", err?.message || "Não foi possível excluir o talhão.");
            }
          },
        },
      ]
    );
  };

  const renderItem = ({ item }: { item: Talhao }) => {
    const isAtivo = item.ativo !== false;
    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.iconCircle}>
            <Ionicons name="grid" size={20} color={palette.primary} />
          </View>
          <View style={styles.cardInfo}>
            <Text style={styles.cardTitle}>{item.nome}</Text>
            <Text style={styles.cardSubtitle}>
              {formatNumber(item.areaHa)} ha
            </Text>
          </View>
          <View style={[styles.statusBadge, isAtivo ? styles.statusActive : styles.statusInactive]}>
            <Text style={[styles.statusText, isAtivo ? styles.statusTextActive : styles.statusTextInactive]}>
              {isAtivo ? "Ativo" : "Inativo"}
            </Text>
          </View>
        </View>

        {item.observacao ? (
          <Text style={styles.cardObs} numberOfLines={2}>
            {item.observacao}
          </Text>
        ) : null}

        <View style={styles.cardActions}>
          <TouchableOpacity
            style={styles.actionBtnSecondary}
            onPress={() =>
              navigation.navigate("AddTalhaoScreen", {
                fazendaId: Number(fazenda.id),
                talhao: item,
              })
            }
            activeOpacity={0.8}
          >
            <Ionicons name="create-outline" size={16} color={palette.secondaryForeground} />
            <Text style={styles.actionBtnSecondaryText}>Editar</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtnDanger}
            onPress={() => handleDelete(item)}
            activeOpacity={0.8}
          >
            <Ionicons name="trash-outline" size={16} color={palette.destructive} />
            <Text style={styles.actionBtnDangerText}>Excluir</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      {/* ─── Header ────────────────────────────────────────────────────────── */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={22} color={palette.foreground} />
        </TouchableOpacity>
        <View style={styles.headerTitles}>
          <Text style={styles.headerTitle}>Talhões</Text>
          <Text style={styles.headerSubtitle} numberOfLines={1}>
            {fazenda.nome}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() =>
            navigation.navigate("AddTalhaoScreen", {
              fazendaId: Number(fazenda.id),
            })
          }
          activeOpacity={0.85}
        >
          <Ionicons name="add" size={24} color={palette.primaryForeground} />
        </TouchableOpacity>
      </View>

      {/* ─── Resumo de Área no Topo ────────────────────────────────────────── */}
      {resumo && (
        <View style={styles.statsContainer}>
          <View style={[styles.statTile, shadowSoft]}>
            <Text style={styles.statLabel}>Total de Talhões</Text>
            <Text style={styles.statValue}>{resumo.totalTalhoes}</Text>
          </View>
          <View style={[styles.statTile, shadowSoft]}>
            <Text style={styles.statLabel}>Área Mapeada</Text>
            <Text style={styles.statValue}>
              {formatNumber(resumo.areaTotalHa)}{" "}
              <Text style={styles.statUnit}>ha</Text>
            </Text>
          </View>
        </View>
      )}

      {/* ─── Lista de Talhões ──────────────────────────────────────────────── */}
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={palette.primary} />
        </View>
      ) : (
        <FlatList
          data={talhoes}
          renderItem={renderItem}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 20 }]}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => {
                setIsRefreshing(true);
                loadData(true);
              }}
              colors={[palette.primary]}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="grid-outline" size={54} color={palette.mutedForeground} />
              <Text style={styles.emptyTitle}>Nenhum talhão cadastrado</Text>
              <Text style={styles.emptySubtitle}>
                Cadastre as parcelas de terra desta fazenda para gerenciar plantios, custos e operações agrícolas.
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 16,
    gap: 12,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: palette.card,
    alignItems: "center",
    justifyContent: "center",
    ...shadowSoft,
  },
  headerTitles: { flex: 1 },
  headerTitle: { fontSize: 20, fontWeight: "700", color: palette.foreground },
  headerSubtitle: { fontSize: 13, color: palette.mutedForeground, marginTop: 2 },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: palette.primary,
    alignItems: "center",
    justifyContent: "center",
    ...shadowSoft,
  },
  statsContainer: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  statTile: {
    flex: 1,
    backgroundColor: palette.card,
    borderRadius: radius.control,
    padding: 14,
  },
  statLabel: { fontSize: 12, color: palette.mutedForeground, fontWeight: "500" },
  statValue: { fontSize: 18, fontWeight: "700", color: palette.foreground, marginTop: 4 },
  statUnit: { fontSize: 13, color: palette.accentText, fontWeight: "700" },
  listContent: { paddingHorizontal: 20, paddingTop: 4, gap: 12 },
  card: {
    backgroundColor: palette.card,
    borderRadius: radius.card,
    padding: 16,
    ...shadowCard,
  },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: palette.secondary,
    alignItems: "center",
    justifyContent: "center",
  },
  cardInfo: { flex: 1 },
  cardTitle: { fontSize: 16, fontWeight: "700", color: palette.foreground },
  cardSubtitle: { fontSize: 13, color: palette.accentText, fontWeight: "600", marginTop: 2 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  statusActive: { backgroundColor: "rgba(75, 121, 64, 0.12)" },
  statusInactive: { backgroundColor: palette.muted },
  statusText: { fontSize: 11, fontWeight: "700" },
  statusTextActive: { color: palette.primary },
  statusTextInactive: { color: palette.mutedForeground },
  cardObs: { fontSize: 13, color: palette.mutedForeground, marginTop: 10, lineHeight: 18 },
  cardActions: { flexDirection: "row", gap: 10, marginTop: 14 },
  actionBtnSecondary: {
    flex: 1,
    height: 38,
    borderRadius: radius.control,
    backgroundColor: palette.secondary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  actionBtnSecondaryText: { fontSize: 13, fontWeight: "600", color: palette.secondaryForeground },
  actionBtnDanger: {
    flex: 1,
    height: 38,
    borderRadius: radius.control,
    backgroundColor: palette.destructiveSoft,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  actionBtnDangerText: { fontSize: 13, fontWeight: "600", color: palette.destructive },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  emptyContainer: { alignItems: "center", justifyContent: "center", marginTop: 60, paddingHorizontal: 30 },
  emptyTitle: { fontSize: 18, fontWeight: "700", color: palette.foreground, marginTop: 16 },
  emptySubtitle: { fontSize: 13, color: palette.mutedForeground, textAlign: "center", marginTop: 6, lineHeight: 18 },
});
