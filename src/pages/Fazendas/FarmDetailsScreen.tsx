// src/pages/Fazendas/FarmDetailsScreen.tsx
import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Linking,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute, RouteProp, useFocusEffect } from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import MapView, { Marker, PROVIDER_GOOGLE } from "react-native-maps";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RootStackParamList, Farm } from "../../screens/Types";
import { deleteFarm, deactivateFarm, activateFarm, fetchFarmById } from "../../services/api";
import { localFarms } from "../../services/offlineStorage";
import { palette, radius, shadowCard, shadowSoft } from "../../theme/tokens";
import { formatNumber, formatCnpj, formatCoord, externalMapUrl } from "./farmUtils";

type RouteProps = RouteProp<RootStackParamList, "FarmDetailsScreen">;
type NavProps = StackNavigationProp<RootStackParamList>;

export default function FarmDetailsScreen() {
  const navigation = useNavigation<NavProps>();
  const route = useRoute<RouteProps>();
  const insets = useSafeAreaInsets();

  const [farm, setFarm] = useState<Farm>(route.params.farm);
  const [isActionLoading, setIsActionLoading] = useState(false);

  // Recarrega os dados da fazenda sempre que a tela receber foco (ex: após voltar de edição)
  useFocusEffect(
    useCallback(() => {
      let isMounted = true;
      fetchFarmById(farm.id)
        .then((fresh) => {
          if (isMounted && fresh) {
            setFarm(fresh);
            localFarms.upsert(fresh);
          }
        })
        .catch(() => {});
      return () => {
        isMounted = false;
      };
    }, [farm.id])
  );

  const isAtiva = farm.ativo !== false;
  const lat = Number(farm.latitude) || 0;
  const lng = Number(farm.longitude) || 0;
  const area = Number(farm.areaTotal) || 0;

  // Abrir no aplicativo externo de mapas
  const handleOpenExternalMap = () => {
    const url = Platform.select({
      ios: `maps:0,0?q=${lat},${lng}(${encodeURIComponent(farm.nome)})`,
      android: `geo:${lat},${lng}?q=${lat},${lng}(${encodeURIComponent(farm.nome)})`,
      default: externalMapUrl(lat, lng),
    });
    Linking.openURL(url || externalMapUrl(lat, lng)).catch(() => {
      Linking.openURL(externalMapUrl(lat, lng));
    });
  };

  // Alternar ativo/desativado
  const handleToggleAtivo = async () => {
    const actionText = isAtiva ? "desativar" : "ativar";
    Alert.alert(
      `Confirmar ${actionText}`,
      `Deseja realmente ${actionText} a fazenda "${farm.nome}"?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: isAtiva ? "Desativar" : "Ativar",
          style: isAtiva ? "destructive" : "default",
          onPress: async () => {
            setIsActionLoading(true);
            try {
              if (isAtiva) {
                await deactivateFarm(farm.id);
              } else {
                await activateFarm(farm.id);
              }
              const updated = { ...farm, ativo: !isAtiva };
              setFarm(updated);
              await localFarms.upsert(updated);
              Alert.alert("Sucesso", `Fazenda ${!isAtiva ? "ativada" : "desativada"} com sucesso.`);
            } catch (err: any) {
              Alert.alert(
                "Atenção",
                err?.message || `Não foi possível ${actionText} a fazenda.`
              );
            } finally {
              setIsActionLoading(false);
            }
          },
        },
      ]
    );
  };

  // Excluir fazenda (com proteção e fallback de desativação)
  const handleDelete = () => {
    Alert.alert(
      "Excluir Fazenda",
      `Tem certeza que deseja excluir permanentemente a fazenda "${farm.nome}"? Esta ação não pode ser desfeita.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Excluir",
          style: "destructive",
          onPress: async () => {
            setIsActionLoading(true);
            try {
              await deleteFarm(farm.id);
              await localFarms.remove(String(farm.id));
              Alert.alert("Sucesso", "Fazenda excluída com sucesso.", [
                { text: "OK", onPress: () => navigation.goBack() },
              ]);
            } catch (err: any) {
              const msg = err?.message || "";
              // Se tiver restrição de chave estrangeira (plantios ou estoque vinculados)
              const isFkError =
                msg.toLowerCase().includes("plantio") ||
                msg.toLowerCase().includes("estoque") ||
                msg.toLowerCase().includes("vinculad") ||
                msg.toLowerCase().includes("item não encontrado ou já deletado");

              if (isFkError) {
                Alert.alert(
                  "Não é possível excluir",
                  "Esta fazenda possui registros de plantios, talhões ou produtos em estoque vinculados a ela.\n\nPara preservar seu histórico, você pode desativá-la em vez de excluir.",
                  [
                    { text: "Cancelar", style: "cancel" },
                    {
                      text: "Desativar Fazenda",
                      style: "destructive",
                      onPress: async () => {
                        try {
                          await deactivateFarm(farm.id);
                          const updated = { ...farm, ativo: false };
                          setFarm(updated);
                          await localFarms.upsert(updated);
                          Alert.alert("Sucesso", "Fazenda desativada com sucesso.");
                        } catch (e: any) {
                          Alert.alert("Erro", e?.message || "Não foi possível desativar.");
                        }
                      },
                    },
                  ]
                );
              } else {
                Alert.alert("Erro ao excluir", msg || "Ocorreu um erro ao excluir a fazenda.");
              }
            } finally {
              setIsActionLoading(false);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
      >
        {/* ─── Mapa Satélite no Topo ────────────────────────────────────────── */}
        <View style={styles.mapContainer}>
          <MapView
            style={StyleSheet.absoluteFill}
            provider={PROVIDER_GOOGLE}
            mapType="satellite"
            initialRegion={{
              latitude: lat,
              longitude: lng,
              latitudeDelta: 0.04,
              longitudeDelta: 0.04,
            }}
            scrollEnabled={false}
            zoomEnabled={false}
            rotateEnabled={false}
            pitchEnabled={false}
          >
            <Marker coordinate={{ latitude: lat, longitude: lng }}>
              <View style={styles.markerCircle}>
                <Ionicons name="location" size={20} color={palette.accentForeground} />
              </View>
            </Marker>
          </MapView>

          {/* Gradiente sutil escuro */}
          <View style={styles.mapGradientOverlay} />

          {/* Botão voltar flutuante */}
          <TouchableOpacity
            style={[styles.mapBackButton, { top: insets.top + 10 }]}
            onPress={() => navigation.goBack()}
            activeOpacity={0.85}
          >
            <Ionicons name="arrow-back-outline" size={24} color={palette.foreground} />
          </TouchableOpacity>

          {/* Badge flutuante de coordenadas */}
          <View style={styles.coordsPill}>
            <Ionicons name="navigate-outline" size={15} color={palette.primary} />
            <Text style={styles.coordsText}>
              {formatCoord(lat)}, {formatCoord(lng)}
            </Text>
          </View>

          {/* Botão "Ver no mapa" */}
          <TouchableOpacity
            style={styles.openMapBtn}
            onPress={handleOpenExternalMap}
            activeOpacity={0.85}
          >
            <Ionicons name="map-outline" size={16} color={palette.foreground} />
            <Text style={styles.openMapBtnText}>Ver no mapa</Text>
          </TouchableOpacity>
        </View>

        {/* ─── Conteúdo da Fazenda ───────────────────────────────────────────── */}
        <View style={styles.content}>
          {/* Título e status */}
          <View style={styles.titleSection}>
            <View style={{ flex: 1 }}>
              <Text style={styles.farmTitle}>{farm.nome}</Text>
              <View style={styles.locationRow}>
                <Ionicons name="location-outline" size={16} color={palette.mutedForeground} />
                <Text style={styles.locationText}>
                  {farm.municipio} - {farm.uf}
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

          {/* Grid de Informações */}
          <View style={styles.infoGrid}>
            {/* Card de Área Total */}
            <View style={[styles.infoTileSpan2, shadowSoft]}>
              <Text style={styles.infoTileLabel}>Área total</Text>
              <View style={styles.areaRow}>
                <Text style={styles.areaValue}>{area > 0 ? formatNumber(area) : "—"}</Text>
                {area > 0 && (
                  <View style={styles.areaUnitBadge}>
                    <Text style={styles.areaUnitBadgeText}>ha</Text>
                  </View>
                )}
              </View>
            </View>

            {/* CNPJ */}
            <View style={[styles.infoTile, shadowSoft]}>
              <Text style={styles.infoTileLabel}>CNPJ</Text>
              <Text style={styles.infoTileValue} numberOfLines={1}>
                {farm.cnpj ? formatCnpj(farm.cnpj) : "Não informado"}
              </Text>
            </View>

            {/* Solo */}
            <View style={[styles.infoTile, shadowSoft]}>
              <Text style={styles.infoTileLabel}>Solo predominante</Text>
              <Text style={styles.infoTileValue} numberOfLines={1}>
                {farm.soloPredominante || "—"}
              </Text>
            </View>

            {/* Cultivo */}
            <View style={[styles.infoTile, shadowSoft]}>
              <Text style={styles.infoTileLabel}>Cultivo predominante</Text>
              <Text style={styles.infoTileValue} numberOfLines={1}>
                {farm.cultivoPredominante || "—"}
              </Text>
            </View>

            {/* Latitude */}
            <View style={[styles.infoTile, shadowSoft]}>
              <Text style={styles.infoTileLabel}>Latitude</Text>
              <Text style={styles.infoTileValue} numberOfLines={1}>
                {formatCoord(lat)}
              </Text>
            </View>

            {/* Longitude */}
            <View style={[styles.infoTileSpan2, shadowSoft]}>
              <Text style={styles.infoTileLabel}>Longitude</Text>
              <Text style={styles.infoTileValue} numberOfLines={1}>
                {formatCoord(lng)}
              </Text>
            </View>
          </View>

          {/* Atalhos rápidos (Talhões, Estoque, Plantios) */}
          <View style={styles.quickNavRow}>
            <TouchableOpacity
              style={[styles.quickNavTile, shadowSoft]}
              onPress={() => navigation.navigate("TalhoesScreen", { fazenda: farm })}
              activeOpacity={0.8}
            >
              <View style={styles.quickNavIconCircle}>
                <Ionicons name="grid-outline" size={22} color={palette.primary} />
              </View>
              <Text style={styles.quickNavLabel}>Talhões</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.quickNavTile, shadowSoft]}
              onPress={() => navigation.navigate("EstoqueScreen", { fazenda: farm })}
              activeOpacity={0.8}
            >
              <View style={styles.quickNavIconCircle}>
                <Ionicons name="cube-outline" size={22} color={palette.primary} />
              </View>
              <Text style={styles.quickNavLabel}>Estoque</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.quickNavTile, shadowSoft]}
              onPress={() => navigation.navigate("PlantioScreen")}
              activeOpacity={0.8}
            >
              <View style={styles.quickNavIconCircle}>
                <Ionicons name="leaf-outline" size={22} color={palette.primary} />
              </View>
              <Text style={styles.quickNavLabel}>Plantios</Text>
            </TouchableOpacity>
          </View>

          {/* Botões de Ação Principal */}
          <View style={styles.actionButtonsCol}>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => navigation.navigate("AddFarmScreen", { farm })}
              activeOpacity={0.85}
            >
              <Ionicons name="create-outline" size={20} color={palette.primaryForeground} />
              <Text style={styles.primaryBtnText}>Editar fazenda</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={handleToggleAtivo}
              disabled={isActionLoading}
              activeOpacity={0.85}
            >
              {isActionLoading ? (
                <ActivityIndicator color={palette.foreground} size="small" />
              ) : (
                <>
                  <Ionicons name="power-outline" size={20} color={palette.foreground} />
                  <Text style={styles.secondaryBtnText}>
                    {isAtiva ? "Desativar fazenda" : "Ativar fazenda"}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* Zona de Perigo */}
          <View style={styles.dangerZone}>
            <Text style={styles.dangerTitle}>Zona de perigo</Text>
            <Text style={styles.dangerDescription}>
              Fazendas com plantios ou estoque vinculados não podem ser excluídas, apenas desativadas.
            </Text>
            <TouchableOpacity
              style={styles.dangerBtn}
              onPress={handleDelete}
              disabled={isActionLoading}
              activeOpacity={0.85}
            >
              <Ionicons name="trash-outline" size={18} color={palette.destructiveForeground} />
              <Text style={styles.dangerBtnText}>Excluir fazenda</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.background,
  },
  mapContainer: {
    height: 250,
    width: "100%",
    backgroundColor: palette.secondaryForeground,
    borderBottomLeftRadius: radius.hero,
    borderBottomRightRadius: radius.hero,
    overflow: "hidden",
  },
  mapGradientOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0,0,0,0.15)",
  },
  mapBackButton: {
    position: "absolute",
    left: 18,
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: palette.whiteOverlay95,
    alignItems: "center",
    justifyContent: "center",
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  markerCircle: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: palette.accent,
    borderWidth: 3,
    borderColor: palette.white,
    alignItems: "center",
    justifyContent: "center",
    elevation: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  coordsPill: {
    position: "absolute",
    bottom: 16,
    left: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: palette.whiteOverlay95,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.full,
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
  },
  coordsText: {
    fontSize: 12,
    fontWeight: "700",
    color: palette.foreground,
  },
  openMapBtn: {
    position: "absolute",
    bottom: 16,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: palette.whiteOverlay95,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.full,
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
  },
  openMapBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: palette.foreground,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  titleSection: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  farmTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: palette.foreground,
    letterSpacing: -0.3,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  locationText: {
    fontSize: 14,
    color: palette.mutedForeground,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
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
    fontWeight: "700",
  },
  statusTextActive: {
    color: palette.primary,
  },
  statusTextInactive: {
    color: palette.mutedForeground,
  },

  // Grid de informações
  infoGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 22,
  },
  infoTileSpan2: {
    width: "100%",
    backgroundColor: palette.card,
    borderRadius: radius.lg,
    padding: 16,
  },
  infoTile: {
    width: "48.3%",
    backgroundColor: palette.card,
    borderRadius: radius.lg,
    padding: 14,
  },
  infoTileLabel: {
    fontSize: 12,
    fontWeight: "500",
    color: palette.mutedForeground,
  },
  infoTileValue: {
    fontSize: 14,
    fontWeight: "700",
    color: palette.foreground,
    marginTop: 4,
  },
  areaRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
    marginTop: 4,
  },
  areaValue: {
    fontSize: 30,
    fontWeight: "800",
    color: palette.accent,
  },
  areaUnitBadge: {
    backgroundColor: palette.accentSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.xs,
  },
  areaUnitBadgeText: {
    fontSize: 12,
    fontWeight: "700",
    color: palette.accentText,
  },

  // Atalhos rápidos
  quickNavRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 20,
  },
  quickNavTile: {
    flex: 1,
    backgroundColor: palette.card,
    borderRadius: radius.xl,
    paddingVertical: 18,
    alignItems: "center",
    gap: 8,
  },
  quickNavIconCircle: {
    width: 46,
    height: 46,
    borderRadius: radius.full,
    backgroundColor: palette.secondary,
    alignItems: "center",
    justifyContent: "center",
  },
  quickNavLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: palette.foreground,
  },

  // Ações
  actionButtonsCol: {
    gap: 12,
    marginTop: 24,
  },
  primaryBtn: {
    height: 52,
    backgroundColor: palette.primary,
    borderRadius: radius.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: "700",
    color: palette.primaryForeground,
  },
  secondaryBtn: {
    height: 52,
    backgroundColor: "transparent",
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: palette.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  secondaryBtnText: {
    fontSize: 15,
    fontWeight: "700",
    color: palette.foreground,
  },

  // Danger zone
  dangerZone: {
    marginTop: 32,
    padding: 18,
    borderRadius: radius.lg,
    backgroundColor: palette.destructiveSoft,
    borderWidth: 1,
    borderColor: palette.destructiveBorder,
  },
  dangerTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: palette.destructive,
  },
  dangerDescription: {
    fontSize: 13,
    color: palette.mutedForeground,
    marginTop: 4,
    lineHeight: 18,
  },
  dangerBtn: {
    height: 46,
    backgroundColor: palette.destructive,
    borderRadius: radius.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 14,
  },
  dangerBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: palette.destructiveForeground,
  },
});
