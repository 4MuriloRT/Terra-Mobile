// src/pages/Plantio/PlantioDetailsScreen.tsx
// Detalhes do Plantio com visão hierárquica:
//   Plantio (resumo + status) → timeline de Operações → Aplicações (insumos)
// As aplicações são carregadas sob demanda ao expandir uma operação de
// defensivo/fertilizante (GET /aplicacao-plantio/operacao/:id).

import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
  LayoutAnimation,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute, RouteProp, useFocusEffect } from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  RootStackParamList,
  Plantio,
  OperacaoPlantio,
  Aplicacao,
  StatusPlantio,
} from "../../screens/Types";
import {
  fetchOperacoesByPlantio,
  fetchAplicacoesByOperacao,
  fetchPlantioById,
  fetchTalhoesByFazenda,
  updateStatusPlantio,
} from "../../services/api";
import { localAplicacoes, localOperacoes, localTalhoes } from "../../services/offlineStorage";
import { useNetworkStatus } from "../../hooks/useNetworkStatus";
import { palette, radius, shadowCard, shadowSoft } from "../../theme/tokens";
import StatusStepper from "./components/StatusStepper";
import OperacaoTimelineItem from "./components/OperacaoTimelineItem";
import {
  STATUS_META,
  etapaAceitaAplicacao,
  formatCurrency,
  formatDate,
  formatDecimal,
  isPlanoError,
} from "./plantioUtils";

type NavigationProp = StackNavigationProp<RootStackParamList>;
type RouteType = RouteProp<RootStackParamList, "PlantioDetailsScreen">;

export default function PlantioDetailsScreen() {
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<RouteType>();
  const insets = useSafeAreaInsets();
  const { isOnline } = useNetworkStatus();

  const [plantio, setPlantio] = useState<Plantio>(route.params.plantio);
  const [operacoes, setOperacoes] = useState<OperacaoPlantio[]>([]);
  const [talhoesNome, setTalhoesNome] = useState<Record<number, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isFromCache, setIsFromCache] = useState(false);
  const [planoBloqueado, setPlanoBloqueado] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Nível 3: aplicações por operação (lazy)
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const [aplicacoes, setAplicacoes] = useState<Record<number, Aplicacao[]>>({});
  const [loadingAplic, setLoadingAplic] = useState<Record<number, boolean>>({});
  const [erroAplic, setErroAplic] = useState<Record<number, string | null>>({});
  const expandedRef = useRef(expanded);
  expandedRef.current = expanded;

  const idPlantio = plantio.id;
  const idFazenda = Number(plantio.idFazenda);

  // ─── Carregamento ──────────────────────────────────────────────────────────

  const loadAplicacoes = useCallback(
    async (idOperacao: number) => {
      setLoadingAplic((p) => ({ ...p, [idOperacao]: true }));
      setErroAplic((p) => ({ ...p, [idOperacao]: null }));
      try {
        if (!isOnline) throw new Error("offline");
        const list = await fetchAplicacoesByOperacao(idOperacao);
        setAplicacoes((p) => ({ ...p, [idOperacao]: list }));
        await localAplicacoes.upsertMany(list);
      } catch (err: any) {
        const cached = await localAplicacoes.getByOperacao(idOperacao);
        if (cached.length > 0 || err?.message === "offline") {
          setAplicacoes((p) => ({ ...p, [idOperacao]: cached }));
        } else {
          setErroAplic((p) => ({
            ...p,
            [idOperacao]: err?.message || "Não foi possível carregar as aplicações.",
          }));
        }
      } finally {
        setLoadingAplic((p) => ({ ...p, [idOperacao]: false }));
      }
    },
    [isOnline]
  );

  const loadTalhoes = useCallback(async () => {
    try {
      const list = isOnline
        ? (await fetchTalhoesByFazenda(idFazenda)).data
        : await localTalhoes.getByFazenda(idFazenda);
      setTalhoesNome(Object.fromEntries((list || []).map((t) => [t.id, t.nome])));
    } catch {
      // Talhões são opcionais (recurso Premium); a tela funciona sem os nomes.
    }
  }, [idFazenda, isOnline]);

  const loadData = useCallback(
    async (silent = false) => {
      if (!silent) setIsLoading(true);
      try {
        if (isOnline) {
          const [ops, fresh] = await Promise.all([
            fetchOperacoesByPlantio(idPlantio),
            fetchPlantioById(idPlantio).catch(() => null),
          ]);
          setOperacoes(ops);
          setIsFromCache(false);
          setPlanoBloqueado(false);
          await localOperacoes.upsertMany(ops);
          // Mantém relações (cultivar/fazenda) que a rota por ID pode não incluir.
          if (fresh) {
            setPlantio((prev) => ({
              ...prev,
              ...fresh,
              cultivar: fresh.cultivar ?? prev.cultivar,
              fazenda: fresh.fazenda ?? prev.fazenda,
            }));
          }
        } else {
          setOperacoes(await localOperacoes.getByPlantio(idPlantio));
          setIsFromCache(true);
        }
      } catch (err: any) {
        if (isPlanoError(err)) {
          setPlanoBloqueado(true);
          setOperacoes([]);
        } else {
          setOperacoes(await localOperacoes.getByPlantio(idPlantio));
          setIsFromCache(true);
        }
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
      // Recarrega as aplicações das operações já expandidas (pode ter havido cadastro).
      expandedRef.current.forEach((id) => loadAplicacoes(id));
    },
    [idPlantio, isOnline, loadAplicacoes]
  );

  useFocusEffect(
    useCallback(() => {
      loadData();
      loadTalhoes();
    }, [loadData, loadTalhoes])
  );

  // ─── Derivados ─────────────────────────────────────────────────────────────

  const resumo = useMemo(() => {
    const custoOperacoes = operacoes.reduce((acc, o) => acc + (o.custoTotal ?? 0), 0);
    const area = plantio.areaPlantada || 0;
    return {
      custoOperacoes,
      custoPorHa: area > 0 ? custoOperacoes / area : 0,
    };
  }, [operacoes, plantio.areaPlantada]);

  const talhaoPlantio =
    plantio.talhao?.nome ?? (plantio.idTalhao ? talhoesNome[plantio.idTalhao] : undefined);
  const subtitulo = [plantio.fazenda?.nome ?? route.params.fazendaNome, talhaoPlantio]
    .filter(Boolean)
    .join(" · ");
  const status = STATUS_META[plantio.statusPlantio] ?? STATUS_META.PLANEJADO;

  // ─── Ações ─────────────────────────────────────────────────────────────────

  const toggleOperacao = (op: OperacaoPlantio) => {
    if (!etapaAceitaAplicacao(op.tipoEtapa)) return;
    const abrindo = !expanded.has(op.id);
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(op.id)) next.delete(op.id);
      else next.add(op.id);
      return next;
    });
    if (abrindo && !aplicacoes[op.id]) loadAplicacoes(op.id);
  };

  const handleChangeStatus = (novo: StatusPlantio) => {
    if (!isOnline) {
      Alert.alert("Sem conexão", "Conecte-se à internet para alterar o status do plantio.");
      return;
    }
    Alert.alert(
      "Alterar status",
      `Mudar o status de "${status.label}" para "${STATUS_META[novo].label}"?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Alterar",
          onPress: async () => {
            setUpdatingStatus(true);
            try {
              const updated = await updateStatusPlantio(idPlantio, novo);
              setPlantio((prev) => ({ ...prev, statusPlantio: updated?.statusPlantio ?? novo }));
            } catch (err: any) {
              Alert.alert("Erro", err?.message || "Não foi possível alterar o status.");
            } finally {
              setUpdatingStatus(false);
            }
          },
        },
      ]
    );
  };

  const goAddOperacao = () =>
    navigation.navigate("AddOperacaoScreen", {
      plantioId: idPlantio,
      areaMaxima: plantio.areaPlantada,
    });

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <View style={styles.screen}>
      {/* ── Header ── */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          accessibilityLabel="Voltar"
        >
          <Ionicons name="arrow-back" size={22} color={palette.foreground} />
        </TouchableOpacity>
        <View style={styles.headerTitles}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {plantio.cultivar?.nomePopular || `Plantio #${idPlantio}`}
          </Text>
          {subtitulo ? (
            <Text style={styles.headerSubtitle} numberOfLines={1}>
              {subtitulo}
            </Text>
          ) : null}
        </View>
        <View style={[styles.statusPill, { backgroundColor: status.bg }]}>
          <Text style={[styles.statusPillText, { color: status.color }]}>{status.label}</Text>
        </View>
      </View>

      {isFromCache && (
        <View style={styles.cacheWarning}>
          <Ionicons name="cloud-offline-outline" size={14} color={palette.accentText} />
          <Text style={styles.cacheText}>Exibindo dados salvos no aparelho (offline)</Text>
        </View>
      )}

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => {
              setIsRefreshing(true);
              loadData(true);
            }}
            colors={[palette.primary]}
            tintColor={palette.primary}
          />
        }
      >
        {/* ── Resumo do plantio (nível 1) ── */}
        <View style={styles.statsGrid}>
          <StatTile icon="resize-outline" label="Área plantada" value={`${formatDecimal(plantio.areaPlantada)} ha`} />
          <StatTile icon="calendar-outline" label="Data do plantio" value={formatDate(plantio.dataPlantio)} />
          <StatTile
            icon="time-outline"
            label="Colheita prevista"
            value={formatDate(plantio.dataPrevistaColheita)}
          />
          <StatTile
            icon="cash-outline"
            label="Custo das operações"
            value={formatCurrency(resumo.custoOperacoes)}
            hint={resumo.custoPorHa > 0 ? `${formatCurrency(resumo.custoPorHa)}/ha` : undefined}
            highlight
          />
        </View>

        {/* ── Ciclo / status ── */}
        <View style={styles.card}>
          <View style={styles.cardTitleRow}>
            <Text style={styles.sectionTitle}>Ciclo do plantio</Text>
            {updatingStatus && <ActivityIndicator size="small" color={palette.primary} />}
          </View>
          <StatusStepper
            status={plantio.statusPlantio}
            onSelect={handleChangeStatus}
            disabled={updatingStatus}
          />
          <Text style={styles.cardHint}>
            O status também avança sozinho ao registrar Preparo de solo, Semeadura ou Colheita.
          </Text>
        </View>

        {/* ── Timeline de operações (nível 2) ── */}
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Operações</Text>
            {!planoBloqueado && operacoes.length > 0 && (
              <Text style={styles.sectionSub}>
                {operacoes.length} {operacoes.length === 1 ? "etapa registrada" : "etapas registradas"}
              </Text>
            )}
          </View>
          {!planoBloqueado && (
            <TouchableOpacity style={styles.addBtn} onPress={goAddOperacao} activeOpacity={0.85}>
              <Ionicons name="add" size={18} color={palette.primaryForeground} />
              <Text style={styles.addBtnText}>Adicionar</Text>
            </TouchableOpacity>
          )}
        </View>

        {isLoading ? (
          <ActivityIndicator size="large" color={palette.primary} style={{ marginTop: 30 }} />
        ) : planoBloqueado ? (
          <View style={[styles.card, styles.lockedCard]}>
            <View style={styles.lockedIcon}>
              <Ionicons name="lock-closed" size={22} color={palette.accentText} />
            </View>
            <Text style={styles.lockedTitle}>Recurso do plano Pro</Text>
            <Text style={styles.lockedText}>
              O registro de operações e aplicações de insumos está disponível nos planos Pro e
              Premium. Atualize seu plano para acompanhar o ciclo completo da safra.
            </Text>
          </View>
        ) : operacoes.length === 0 ? (
          <View style={[styles.card, styles.emptyCard]}>
            <Ionicons name="git-commit-outline" size={42} color={palette.mutedForeground} />
            <Text style={styles.emptyTitle}>Nenhuma operação registrada</Text>
            <Text style={styles.emptyText}>
              Registre as etapas do ciclo — preparo de solo, semeadura, aplicações, irrigação e
              colheita — para acompanhar custos por hectare.
            </Text>
            <TouchableOpacity style={styles.emptyBtn} onPress={goAddOperacao} activeOpacity={0.85}>
              <Text style={styles.emptyBtnText}>Registrar primeira operação</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View>
            {operacoes.map((op, index) => (
              <OperacaoTimelineItem
                key={op.id}
                operacao={op}
                talhaoNome={op.talhao?.nome ?? (op.idTalhao ? talhoesNome[op.idTalhao] : undefined)}
                isFirst={index === 0}
                isLast={index === operacoes.length - 1}
                expanded={expanded.has(op.id)}
                aplicacoes={aplicacoes[op.id]}
                loadingAplicacoes={!!loadingAplic[op.id]}
                aplicacoesError={erroAplic[op.id]}
                onToggle={() => toggleOperacao(op)}
                onRetryAplicacoes={() => loadAplicacoes(op.id)}
                onAddAplicacao={() =>
                  navigation.navigate("AddAplicacaoScreen", {
                    operacaoId: op.id,
                    areaHa: op.areaHa,
                  })
                }
              />
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

// ─── Sub-componente: tile de estatística ─────────────────────────────────────

function StatTile({
  icon,
  label,
  value,
  hint,
  highlight,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  hint?: string;
  highlight?: boolean;
}) {
  return (
    <View style={[styles.statTile, highlight && styles.statTileHighlight]}>
      <View style={styles.statLabelRow}>
        <Ionicons name={icon} size={13} color={highlight ? palette.accentText : palette.mutedForeground} />
        <Text style={styles.statLabel} numberOfLines={1}>
          {label}
        </Text>
      </View>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {hint ? <Text style={styles.statHint}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 14,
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
  statusPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.full },
  statusPillText: { fontSize: 11, fontWeight: "700" },
  cacheWarning: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginHorizontal: 20,
    marginBottom: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: radius.control,
    backgroundColor: palette.accentSoft,
  },
  cacheText: { fontSize: 12, color: palette.accentText, fontWeight: "600" },
  content: { paddingHorizontal: 20, paddingTop: 4, gap: 14 },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  statTile: {
    flexBasis: "47%",
    flexGrow: 1,
    backgroundColor: palette.card,
    borderRadius: radius.control,
    padding: 14,
    ...shadowSoft,
  },
  statTileHighlight: { backgroundColor: "#fbf6f0", borderWidth: 1, borderColor: palette.accentSoft },
  statLabelRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  statLabel: { flex: 1, fontSize: 12, color: palette.mutedForeground, fontWeight: "500" },
  statValue: { fontSize: 17, fontWeight: "700", color: palette.foreground, marginTop: 6 },
  statHint: { fontSize: 12, color: palette.accentText, fontWeight: "600", marginTop: 2 },
  card: {
    backgroundColor: palette.card,
    borderRadius: radius.card,
    padding: 16,
    ...shadowCard,
  },
  cardTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  cardHint: { fontSize: 12, color: palette.mutedForeground, marginTop: 14, lineHeight: 17 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: palette.foreground },
  sectionSub: { fontSize: 12, color: palette.mutedForeground, marginTop: 2 },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: radius.full,
    backgroundColor: palette.primary,
    ...shadowSoft,
  },
  addBtnText: { fontSize: 13, fontWeight: "700", color: palette.primaryForeground },
  emptyCard: { alignItems: "center", paddingVertical: 28 },
  emptyTitle: { fontSize: 16, fontWeight: "700", color: palette.foreground, marginTop: 12 },
  emptyText: {
    fontSize: 13,
    color: palette.mutedForeground,
    textAlign: "center",
    marginTop: 6,
    lineHeight: 18,
  },
  emptyBtn: {
    marginTop: 16,
    height: 42,
    paddingHorizontal: 18,
    borderRadius: radius.control,
    backgroundColor: palette.secondary,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyBtnText: { fontSize: 13, fontWeight: "700", color: palette.secondaryForeground },
  lockedCard: { alignItems: "center", paddingVertical: 24 },
  lockedIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: palette.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  lockedTitle: { fontSize: 16, fontWeight: "700", color: palette.foreground, marginTop: 12 },
  lockedText: {
    fontSize: 13,
    color: palette.mutedForeground,
    textAlign: "center",
    marginTop: 6,
    lineHeight: 18,
  },
});
