// src/pages/Fazendas/FazendasScreen.tsx
import React, { useState, useCallback, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  ActivityIndicator,
  Alert,
  StatusBar,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RootStackParamList, Farm } from "../../screens/Types";
import { fetchFarms } from "../../services/api";
import { localFarms } from "../../services/offlineStorage";
import { useNetworkStatus } from "../../hooks/useNetworkStatus";
import { palette, radius, shadowCard, shadowSoft } from "../../theme/tokens";
import { formatNumber } from "./farmUtils";

type NavigationProp = StackNavigationProp<RootStackParamList>;
type FilterType = "todas" | "ativas" | "inativas";

export default function FazendasScreen() {
  const navigation = useNavigation<NavigationProp>();
  const insets = useSafeAreaInsets();
  const { isOnline } = useNetworkStatus();

  const [fazendas, setFazendas] = useState<Farm[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isFromCache, setIsFromCache] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState<FilterType>("todas");

  const loadFazendas = async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      if (isOnline) {
        const result = await fetchFarms();
        const data = Array.isArray(result?.data) ? result.data : [];
        setFazendas(data);
        await localFarms.save(data);
        setIsFromCache(false);
      } else {
        const cached = await localFarms.getAll();
        setFazendas(cached || []);
        setIsFromCache(true);
      }
    } catch (error: any) {
      try {
        const cached = await localFarms.getAll();
        setFazendas(cached || []);
        setIsFromCache(true);
      } catch {
        Alert.alert("Erro", error?.message || "Não foi possível carregar as fazendas.");
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadFazendas();
    }, [isOnline])
  );

  const onRefresh = () => {
    setIsRefreshing(true);
    loadFazendas(true);
  };

  // Filtragem e busca
  const filteredFazendas = useMemo(() => {
    return fazendas.filter((f) => {
      // Filtro de status
      if (filterType === "ativas" && !f.ativo) return false;
      if (filterType === "inativas" && f.ativo) return false;

      // Busca por nome ou município
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchNome = (f.nome || "").toLowerCase().includes(q);
        const matchMunicipio = (f.municipio || "").toLowerCase().includes(q);
        const matchUf = (f.uf || "").toLowerCase().includes(q);
        const matchCultivo = (f.cultivoPredominante || "").toLowerCase().includes(q);
        if (!matchNome && !matchMunicipio && !matchUf && !matchCultivo) return false;
      }

      return true;
    });
  }, [fazendas, filterType, searchQuery]);

  // Estatísticas
  const totalArea = useMemo(() => {
    return fazendas.reduce((acc, curr) => {
      const area = Number(curr.areaTotal);
      return acc + (isNaN(area) ? 0 : area);
    }, 0);
  }, [fazendas]);

  const renderItem = ({ item }: { item: Farm }) => {
    const isAtiva = item.ativo !== false;
    const area = Number(item.areaTotal) || 0;

    return (
      <TouchableOpacity
        style={[styles.farmCard, !isAtiva && styles.farmCardInactive]}
        activeOpacity={0.85}
        onPress={() => navigation.navigate("FarmDetailsScreen", { farm: item })}
      >
        {/* Cabeçalho do card */}
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderInfo}>
            <Text style={styles.farmTitle} numberOfLines={1}>
              {item.nome}
            </Text>
            <View style={styles.locationRow}>
              <Ionicons name="location-outline" size={15} color={palette.mutedForeground} />
              <Text style={styles.locationText} numberOfLines={1}>
                {item.municipio} - {item.uf}
              </Text>
            </View>
          </View>
          <View
            style={[
              styles.statusBadge,
              isAtiva ? styles.statusBadgeActive : styles.statusBadgeInactive,
            ]}
          >
            <Text
              style={[
                styles.statusText,
                isAtiva ? styles.statusTextActive : styles.statusTextInactive,
              ]}
            >
              {isAtiva ? "Ativa" : "Inativa"}
            </Text>
          </View>
        </View>

        {/* Linha de tags */}
        <View style={styles.tagsRow}>
          {area > 0 && (
            <View style={styles.areaBadge}>
              <Text style={styles.areaBadgeValue}>{formatNumber(area)}</Text>
              <Text style={styles.areaBadgeUnit}>ha</Text>
            </View>
          )}

          {!!item.cultivoPredominante && (
            <View style={styles.tagChip}>
              <Text style={styles.tagChipText}>{item.cultivoPredominante}</Text>
            </View>
          )}

          {!!item.soloPredominante && (
            <Text style={styles.soilText} numberOfLines={1}>
              {item.soloPredominante}
            </Text>
          )}
        </View>

        {/* Rodapé com atalhos rápidos */}
        <View style={styles.cardFooter}>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => navigation.navigate("TalhoesScreen", { fazenda: item })}
            activeOpacity={0.7}
          >
            <Ionicons name="grid-outline" size={16} color={palette.secondaryForeground} />
            <Text style={styles.actionBtnText}>Talhões</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => navigation.navigate("EstoqueScreen", { fazenda: item })}
            activeOpacity={0.7}
          >
            <Ionicons name="cube-outline" size={16} color={palette.secondaryForeground} />
            <Text style={styles.actionBtnText}>Estoque</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  const renderEmptyComponent = () => {
    if (isLoading) return null;

    if (searchQuery.trim() || filterType !== "todas") {
      return (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="search-outline" size={28} color={palette.mutedForeground} />
          </View>
          <Text style={styles.emptyTitle}>Nenhuma fazenda encontrada</Text>
          <Text style={styles.emptySubtitle}>
            Tente mudar os termos da busca ou ajustar os filtros.
          </Text>
          <TouchableOpacity
            style={styles.emptyResetBtn}
            onPress={() => {
              setSearchQuery("");
              setFilterType("todas");
            }}
          >
            <Text style={styles.emptyResetText}>Limpar filtros</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <View style={styles.emptyCard}>
        <View style={styles.emptyIconCircle}>
          <Ionicons name="leaf-outline" size={32} color={palette.primary} />
        </View>
        <Text style={styles.emptyTitle}>Nenhuma fazenda cadastrada</Text>
        <Text style={styles.emptySubtitle}>
          Cadastre sua primeira propriedade para começar a gerenciar talhões e estoque.
        </Text>
        <TouchableOpacity
          style={styles.emptyPrimaryBtn}
          onPress={() => navigation.navigate("AddFarmScreen", {})}
          activeOpacity={0.85}
        >
          <Ionicons name="add-circle-outline" size={20} color={palette.white} />
          <Text style={styles.emptyPrimaryBtnText}>Cadastrar primeira fazenda</Text>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" backgroundColor={palette.hero} />

      {/* ─── Header Verde-Floresta ────────────────────────────────────────────── */}
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <View style={styles.headerTopRow}>
          <View>
            <Text style={styles.headerTitle}>Minhas Fazendas</Text>
            <Text style={styles.headerSubtitle}>
              {fazendas.length} {fazendas.length === 1 ? "fazenda cadastrada" : "fazendas cadastradas"}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => navigation.navigate("AddFarmScreen", {})}
            activeOpacity={0.85}
            accessibilityLabel="Adicionar fazenda"
          >
            <Ionicons name="add-outline" size={28} color={palette.white} />
          </TouchableOpacity>
        </View>

        {/* Barra de pesquisa */}
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={20} color={palette.whiteOverlay70} />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar por nome ou município"
            placeholderTextColor={palette.whiteOverlay60}
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery("")}>
              <Ionicons name="close-circle" size={18} color={palette.whiteOverlay70} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* ─── Conteúdo Rolável ─────────────────────────────────────────────────── */}
      <FlatList
        data={filteredFazendas}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 100 }]}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor={palette.primary}
            colors={[palette.primary]}
          />
        }
        ListHeaderComponent={
          <>
            {/* Filtros em chips */}
            <View style={styles.filterRow}>
              <TouchableOpacity
                style={[styles.filterChip, filterType === "todas" && styles.filterChipActive]}
                onPress={() => setFilterType("todas")}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    filterType === "todas" && styles.filterChipTextActive,
                  ]}
                >
                  Todas
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.filterChip, filterType === "ativas" && styles.filterChipActive]}
                onPress={() => setFilterType("ativas")}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    filterType === "ativas" && styles.filterChipTextActive,
                  ]}
                >
                  Ativas
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.filterChip, filterType === "inativas" && styles.filterChipActive]}
                onPress={() => setFilterType("inativas")}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    filterType === "inativas" && styles.filterChipTextActive,
                  ]}
                >
                  Inativas
                </Text>
              </TouchableOpacity>
            </View>

            {/* Stat tiles */}
            <View style={styles.statsRow}>
              <View style={[styles.statTile, shadowSoft]}>
                <Text style={styles.statLabel}>Total de fazendas</Text>
                <Text style={styles.statValue}>{fazendas.length}</Text>
              </View>

              <View style={[styles.statTile, shadowSoft]}>
                <Text style={styles.statLabel}>Área total</Text>
                <View style={styles.statAreaRow}>
                  <Text style={[styles.statValue, { color: palette.accent }]}>
                    {formatNumber(totalArea)}
                  </Text>
                  <View style={styles.areaUnitBadge}>
                    <Text style={styles.areaUnitBadgeText}>ha</Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Aviso offline */}
            {isFromCache && (
              <View style={styles.offlineBanner}>
                <Ionicons name="cloud-offline-outline" size={18} color={palette.accentText} />
                <Text style={styles.offlineBannerText}>Exibindo dados salvos (offline)</Text>
              </View>
            )}

            {isLoading && !isRefreshing && (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={palette.primary} />
                <Text style={styles.loadingText}>Carregando fazendas...</Text>
              </View>
            )}
          </>
        }
        ListEmptyComponent={renderEmptyComponent}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.background,
  },
  header: {
    backgroundColor: palette.hero,
    borderBottomLeftRadius: radius.hero,
    borderBottomRightRadius: radius.hero,
    paddingHorizontal: 20,
    paddingBottom: 24,
    ...shadowCard,
  },
  headerTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: palette.white,
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontSize: 14,
    color: palette.whiteOverlay70,
    marginTop: 2,
  },
  addButton: {
    width: 48,
    height: 48,
    borderRadius: radius.full,
    backgroundColor: palette.primary,
    alignItems: "center",
    justifyContent: "center",
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: palette.whiteOverlay10,
    borderRadius: radius.md,
    height: 48,
    paddingHorizontal: 14,
    marginTop: 18,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: palette.white,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 18,
  },
  filterRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 16,
  },
  filterChip: {
    height: 38,
    paddingHorizontal: 18,
    borderRadius: radius.full,
    backgroundColor: palette.card,
    alignItems: "center",
    justifyContent: "center",
    ...shadowSoft,
  },
  filterChipActive: {
    backgroundColor: palette.primary,
  },
  filterChipText: {
    fontSize: 14,
    fontWeight: "500",
    color: palette.mutedForeground,
  },
  filterChipTextActive: {
    color: palette.primaryForeground,
    fontWeight: "600",
  },
  statsRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 18,
  },
  statTile: {
    flex: 1,
    backgroundColor: palette.card,
    borderRadius: radius.lg,
    padding: 16,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: "500",
    color: palette.mutedForeground,
  },
  statValue: {
    fontSize: 24,
    fontWeight: "700",
    color: palette.foreground,
    marginTop: 4,
  },
  statAreaRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
    marginTop: 4,
  },
  areaUnitBadge: {
    backgroundColor: palette.accentSoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.xs,
  },
  areaUnitBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: palette.accentText,
  },
  offlineBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: palette.accentSoft,
    borderRadius: radius.lg,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 16,
  },
  offlineBannerText: {
    fontSize: 13,
    fontWeight: "600",
    color: palette.accentText,
  },
  loadingContainer: {
    paddingVertical: 30,
    alignItems: "center",
    gap: 8,
  },
  loadingText: {
    fontSize: 14,
    color: palette.mutedForeground,
  },

  // Cards de fazenda
  farmCard: {
    backgroundColor: palette.card,
    borderRadius: radius.xl,
    padding: 16,
    marginBottom: 14,
    ...shadowCard,
  },
  farmCardInactive: {
    opacity: 0.65,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  cardHeaderInfo: {
    flex: 1,
  },
  farmTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: palette.foreground,
    letterSpacing: -0.2,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  locationText: {
    fontSize: 13,
    color: palette.mutedForeground,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  statusBadgeActive: {
    backgroundColor: palette.primarySoft,
  },
  statusBadgeInactive: {
    backgroundColor: palette.muted,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "600",
  },
  statusTextActive: {
    color: palette.primary,
  },
  statusTextInactive: {
    color: palette.mutedForeground,
  },
  tagsRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 14,
  },
  areaBadge: {
    flexDirection: "row",
    alignItems: "baseline",
    backgroundColor: palette.accentSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
    gap: 2,
  },
  areaBadgeValue: {
    fontSize: 13,
    fontWeight: "700",
    color: palette.accentText,
  },
  areaBadgeUnit: {
    fontSize: 11,
    fontWeight: "600",
    color: palette.accentText,
  },
  tagChip: {
    backgroundColor: palette.secondary,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  tagChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: palette.secondaryForeground,
  },
  soilText: {
    fontSize: 12,
    color: palette.mutedForeground,
  },
  cardFooter: {
    flexDirection: "row",
    gap: 8,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: palette.border,
  },
  actionBtn: {
    flex: 1,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: palette.secondary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  actionBtnText: {
    fontSize: 13,
    fontWeight: "600",
    color: palette.secondaryForeground,
  },

  // Estado vazio
  emptyCard: {
    backgroundColor: palette.card,
    borderRadius: radius.xl,
    padding: 24,
    alignItems: "center",
    marginTop: 16,
    ...shadowCard,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: radius.full,
    backgroundColor: palette.secondary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: palette.foreground,
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 14,
    color: palette.mutedForeground,
    textAlign: "center",
    marginTop: 6,
    lineHeight: 20,
  },
  emptyPrimaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: palette.primary,
    height: 48,
    paddingHorizontal: 20,
    borderRadius: radius.md,
    marginTop: 20,
    width: "100%",
  },
  emptyPrimaryBtnText: {
    fontSize: 15,
    fontWeight: "600",
    color: palette.primaryForeground,
  },
  emptyResetBtn: {
    marginTop: 16,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  emptyResetText: {
    fontSize: 14,
    fontWeight: "600",
    color: palette.primary,
  },
});
