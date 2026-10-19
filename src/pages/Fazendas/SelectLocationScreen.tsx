// src/pages/Fazendas/SelectLocationScreen.tsx
import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Keyboard,
  Dimensions,
} from "react-native";
import MapView, { Region, MapType, PROVIDER_GOOGLE } from "react-native-maps";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RootStackParamList } from "../../screens/Types";
import { palette, radius, shadowSheet, shadowRaised } from "../../theme/tokens";
import {
  formatCoord,
  reverseGeocode,
  geocodeAddress,
  getCurrentPosition,
  PlaceInfo,
} from "./farmUtils";

type RouteProps = RouteProp<RootStackParamList, "SelectLocationScreen">;
type NavProps = StackNavigationProp<RootStackParamList>;

// Ponto central do Brasil como padrão inicial
const DEFAULT_LATITUDE = -15.7801;
const DEFAULT_LONGITUDE = -47.9292;

export default function SelectLocationScreen() {
  const navigation = useNavigation<NavProps>();
  const route = useRoute<RouteProps>();
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);

  const initialLat = route.params?.initialLatitude || DEFAULT_LATITUDE;
  const initialLng = route.params?.initialLongitude || DEFAULT_LONGITUDE;

  const [currentCoords, setCurrentCoords] = useState({
    latitude: initialLat,
    longitude: initialLng,
  });
  const [mapType, setMapType] = useState<MapType>("satellite");
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [isGpsLoading, setIsGpsLoading] = useState(false);
  const [placeInfo, setPlaceInfo] = useState<PlaceInfo | null>(null);

  const debounceTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Executa reverse geocode com debounce ao movimentar o mapa
  const triggerReverseGeocode = useCallback((lat: number, lng: number) => {
    if (debounceTimeout.current) {
      clearTimeout(debounceTimeout.current);
    }
    setIsGeocoding(true);
    debounceTimeout.current = setTimeout(async () => {
      const info = await reverseGeocode(lat, lng);
      setPlaceInfo(info);
      setIsGeocoding(false);
    }, 450);
  }, []);

  useEffect(() => {
    triggerReverseGeocode(initialLat, initialLng);
    return () => {
      if (debounceTimeout.current) clearTimeout(debounceTimeout.current);
    };
  }, []);

  // Quando o usuário termina de arrastar o mapa
  const handleRegionChangeComplete = (region: Region) => {
    setCurrentCoords({
      latitude: region.latitude,
      longitude: region.longitude,
    });
    triggerReverseGeocode(region.latitude, region.longitude);
  };

  // Buscar endereço/cidade digitado
  const handleSearchAddress = async () => {
    if (!searchQuery.trim()) return;
    Keyboard.dismiss();
    setIsSearching(true);
    try {
      const coords = await geocodeAddress(searchQuery);
      if (coords && mapRef.current) {
        mapRef.current.animateToRegion(
          {
            latitude: coords.latitude,
            longitude: coords.longitude,
            latitudeDelta: 0.05,
            longitudeDelta: 0.05,
          },
          800
        );
      } else {
        Alert.alert("Local não encontrado", "Verifique o termo digitado e tente novamente.");
      }
    } catch {
      Alert.alert("Erro", "Não foi possível realizar a busca.");
    } finally {
      setIsSearching(false);
    }
  };

  // Centralizar na localização atual (GPS)
  const handleGpsCenter = async () => {
    setIsGpsLoading(true);
    try {
      const result = await getCurrentPosition();
      if (result.ok && mapRef.current) {
        mapRef.current.animateToRegion(
          {
            latitude: result.latitude,
            longitude: result.longitude,
            latitudeDelta: 0.03,
            longitudeDelta: 0.03,
          },
          800
        );
      } else if (!result.ok) {
        Alert.alert("Localização indisponível", result.message);
      }
    } finally {
      setIsGpsLoading(false);
    }
  };

  // Confirmar coordenadas selecionadas
  const handleConfirm = () => {
    navigation.navigate("AddFarmScreen", {
      selectedLocation: {
        latitude: currentCoords.latitude,
        longitude: currentCoords.longitude,
        municipio: placeInfo?.municipio,
        uf: placeInfo?.uf,
      },
    });
  };

  return (
    <View style={styles.screen}>
      {/* ─── Mapa Interativo ─────────────────────────────────────────────────── */}
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        provider={PROVIDER_GOOGLE}
        mapType={mapType}
        initialRegion={{
          latitude: initialLat,
          longitude: initialLng,
          latitudeDelta: 0.05,
          longitudeDelta: 0.05,
        }}
        onRegionChangeComplete={handleRegionChangeComplete}
      />

      {/* ─── Topo: Voltar e Barra de Busca ───────────────────────────────────── */}
      <View style={[styles.topBar, { top: insets.top + 10 }]}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.85}
        >
          <Ionicons name="arrow-back-outline" size={24} color={palette.foreground} />
        </TouchableOpacity>

        <View style={styles.searchContainer}>
          <Ionicons name="search-outline" size={20} color={palette.mutedForeground} />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar endereço ou cidade"
            placeholderTextColor={palette.mutedForeground}
            value={searchQuery}
            onChangeText={setSearchQuery}
            onSubmitEditing={handleSearchAddress}
            returnKeyType="search"
          />
          {isSearching ? (
            <ActivityIndicator size="small" color={palette.primary} />
          ) : searchQuery.length > 0 ? (
            <TouchableOpacity onPress={() => setSearchQuery("")}>
              <Ionicons name="close-circle" size={18} color={palette.mutedForeground} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* ─── Controles Flutuantes da Direita ─────────────────────────────────── */}
      <View style={styles.floatingControls}>
        <TouchableOpacity
          style={styles.controlBtn}
          onPress={() => setMapType(mapType === "satellite" ? "standard" : "satellite")}
          activeOpacity={0.85}
        >
          <Ionicons name="layers-outline" size={20} color={palette.primary} />
          <Text style={styles.controlBtnText}>
            {mapType === "satellite" ? "Satélite" : "Padrão"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.controlBtn}
          onPress={handleGpsCenter}
          disabled={isGpsLoading}
          activeOpacity={0.85}
        >
          {isGpsLoading ? (
            <ActivityIndicator size="small" color={palette.primary} />
          ) : (
            <Ionicons name="locate-outline" size={24} color={palette.primary} />
          )}
        </TouchableOpacity>
      </View>

      {/* ─── Pin Central Fixo ─────────────────────────────────────────────────── */}
      <View pointerEvents="none" style={styles.centerMarkerWrapper}>
        <View style={styles.markerCircle}>
          <Ionicons name="location" size={24} color={palette.accentForeground} />
        </View>
        <View style={styles.markerTip} />
      </View>

      {/* ─── Bottom Sheet Inferior ───────────────────────────────────────────── */}
      <View style={[styles.bottomSheet, { paddingBottom: Math.max(insets.bottom, 16) + 10 }]}>
        <View style={styles.sheetHandle} />

        <Text style={styles.sheetTitle}>Local selecionado</Text>

        {/* Coordenadas */}
        <View style={styles.coordsGrid}>
          <View style={styles.coordTile}>
            <Text style={styles.coordLabel}>Latitude</Text>
            <Text style={styles.coordValue}>{formatCoord(currentCoords.latitude)}</Text>
          </View>
          <View style={styles.coordTile}>
            <Text style={styles.coordLabel}>Longitude</Text>
            <Text style={styles.coordValue}>{formatCoord(currentCoords.longitude)}</Text>
          </View>
        </View>

        {/* Município e UF detectados */}
        <View style={styles.placeCard}>
          {isGeocoding ? (
            <>
              <ActivityIndicator size="small" color={palette.primary} />
              <Text style={styles.placeCardLoadingText}>Identificando local...</Text>
            </>
          ) : (
            <>
              <Ionicons name="map-outline" size={20} color={palette.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.placeCardSub}>Município - UF sugeridos</Text>
                <Text style={styles.placeCardMain}>
                  {placeInfo?.municipio
                    ? `${placeInfo.municipio}${placeInfo.uf ? ` - ${placeInfo.uf}` : ""}`
                    : "Ponto em área rural / sem município"}
                </Text>
              </View>
            </>
          )}
        </View>

        {/* Botão de confirmação */}
        <TouchableOpacity
          style={styles.confirmBtn}
          onPress={handleConfirm}
          activeOpacity={0.85}
        >
          <Ionicons name="checkmark-outline" size={22} color={palette.primaryForeground} />
          <Text style={styles.confirmBtnText}>Confirmar localização</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.hero,
  },
  topBar: {
    position: "absolute",
    left: 18,
    right: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    zIndex: 20,
  },
  backButton: {
    width: 48,
    height: 48,
    borderRadius: radius.full,
    backgroundColor: palette.white,
    alignItems: "center",
    justifyContent: "center",
    ...shadowRaised,
  },
  searchContainer: {
    flex: 1,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: palette.white,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    gap: 8,
    ...shadowRaised,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: palette.foreground,
  },
  floatingControls: {
    position: "absolute",
    right: 18,
    top: "35%",
    zIndex: 20,
    gap: 12,
  },
  controlBtn: {
    width: 50,
    height: 50,
    borderRadius: radius.md,
    backgroundColor: palette.white,
    alignItems: "center",
    justifyContent: "center",
    ...shadowRaised,
  },
  controlBtnText: {
    fontSize: 9,
    fontWeight: "700",
    color: palette.primary,
    marginTop: 2,
  },

  // Marcador central
  centerMarkerWrapper: {
    position: "absolute",
    top: "50%",
    left: "50%",
    marginLeft: -24,
    marginTop: -48,
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
  },
  markerCircle: {
    width: 46,
    height: 46,
    borderRadius: radius.full,
    backgroundColor: palette.accent,
    borderWidth: 3,
    borderColor: palette.white,
    alignItems: "center",
    justifyContent: "center",
    ...shadowRaised,
  },
  markerTip: {
    width: 3,
    height: 6,
    backgroundColor: palette.accentForeground,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },

  // Bottom Sheet
  bottomSheet: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: palette.white,
    borderTopLeftRadius: radius.hero,
    borderTopRightRadius: radius.hero,
    paddingHorizontal: 20,
    paddingTop: 12,
    ...shadowSheet,
  },
  sheetHandle: {
    width: 40,
    height: 5,
    borderRadius: radius.full,
    backgroundColor: palette.border,
    alignSelf: "center",
    marginBottom: 12,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: palette.foreground,
    marginBottom: 14,
  },
  coordsGrid: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 12,
  },
  coordTile: {
    flex: 1,
    backgroundColor: palette.muted,
    borderRadius: radius.md,
    padding: 12,
  },
  coordLabel: {
    fontSize: 11,
    fontWeight: "500",
    color: palette.mutedForeground,
  },
  coordValue: {
    fontSize: 15,
    fontWeight: "700",
    color: palette.foreground,
    marginTop: 2,
  },
  placeCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: palette.secondary,
    borderRadius: radius.lg,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 18,
    minHeight: 52,
  },
  placeCardSub: {
    fontSize: 11,
    fontWeight: "500",
    color: palette.mutedForeground,
  },
  placeCardMain: {
    fontSize: 14,
    fontWeight: "700",
    color: palette.secondaryForeground,
  },
  placeCardLoadingText: {
    fontSize: 13,
    fontWeight: "500",
    color: palette.mutedForeground,
  },
  confirmBtn: {
    height: 52,
    borderRadius: radius.md,
    backgroundColor: palette.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    ...shadowRaised,
  },
  confirmBtnText: {
    fontSize: 16,
    fontWeight: "700",
    color: palette.primaryForeground,
  },
});
