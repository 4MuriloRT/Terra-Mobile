// src/pages/Fazendas/AddFarmScreen.tsx
import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Modal,
  FlatList,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MapView, { Marker, PROVIDER_GOOGLE } from "react-native-maps";

import { RootStackParamList, Farm } from "../../screens/Types";
import { createFarm, updateFarm, buildFarmPayload } from "../../services/api";
import { palette, radius, shadowCard, shadowSoft } from "../../theme/tokens";
import {
  UFS,
  SOLOS,
  CULTIVOS,
  OUTRO,
  maskCnpj,
  onlyDigits,
  parseDecimal,
  sanitizeDecimalInput,
  formatCoord,
  formatNumber,
  getCurrentPosition,
  reverseGeocode,
  isValidLatitude,
  isValidLongitude,
} from "./farmUtils";

type AddFarmScreenRouteProp = RouteProp<RootStackParamList, "AddFarmScreen">;
type NavigationProp = StackNavigationProp<RootStackParamList>;

export default function AddFarmScreen() {
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<AddFarmScreenRouteProp>();
  const insets = useSafeAreaInsets();

  const farmToEdit = route.params?.farm;
  const isEditMode = !!farmToEdit;

  // ─── Estados do Formulário ──────────────────────────────────────────────────
  const [nome, setNome] = useState(farmToEdit?.nome || "");
  const [cnpj, setCnpj] = useState(
    farmToEdit?.cnpj ? maskCnpj(farmToEdit.cnpj) : ""
  );

  const [latitude, setLatitude] = useState(
    farmToEdit?.latitude !== undefined ? formatCoord(farmToEdit.latitude) : ""
  );
  const [longitude, setLongitude] = useState(
    farmToEdit?.longitude !== undefined ? formatCoord(farmToEdit.longitude) : ""
  );
  const [municipio, setMunicipio] = useState(farmToEdit?.municipio || "");
  const [uf, setUf] = useState(farmToEdit?.uf || "");

  const [areaTotal, setAreaTotal] = useState(
    farmToEdit?.areaTotal !== undefined && farmToEdit?.areaTotal !== null
      ? formatNumber(farmToEdit.areaTotal)
      : ""
  );

  // Solo e Cultivo
  const [soloSelected, setSoloSelected] = useState<string>(() => {
    if (!farmToEdit?.soloPredominante) return "";
    const match = SOLOS.find(
      (s) => s.toLowerCase() === farmToEdit.soloPredominante?.toLowerCase()
    );
    return match || OUTRO;
  });
  const [customSolo, setCustomSolo] = useState<string>(() => {
    if (!farmToEdit?.soloPredominante) return "";
    const match = SOLOS.find(
      (s) => s.toLowerCase() === farmToEdit.soloPredominante?.toLowerCase()
    );
    return match ? "" : farmToEdit.soloPredominante;
  });

  const [cultivoSelected, setCultivoSelected] = useState<string>(() => {
    if (!farmToEdit?.cultivoPredominante) return "";
    const match = CULTIVOS.find(
      (c) => c.toLowerCase() === farmToEdit.cultivoPredominante?.toLowerCase()
    );
    return match || OUTRO;
  });
  const [customCultivo, setCustomCultivo] = useState<string>(() => {
    if (!farmToEdit?.cultivoPredominante) return "";
    const match = CULTIVOS.find(
      (c) => c.toLowerCase() === farmToEdit.cultivoPredominante?.toLowerCase()
    );
    return match ? "" : farmToEdit.cultivoPredominante;
  });

  // Estados de controle / validação
  const [isGpsLoading, setIsGpsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [isUfModalOpen, setIsUfModalOpen] = useState(false);

  // Monitorar retorno da seleção de mapa
  useEffect(() => {
    if (route.params?.selectedLocation) {
      const loc = route.params.selectedLocation;
      setLatitude(formatCoord(loc.latitude));
      setLongitude(formatCoord(loc.longitude));
      if (loc.municipio) setMunicipio(loc.municipio);
      if (loc.uf) setUf(loc.uf);

      // Limpa eventuais erros nos campos atualizados
      setErrors((prev) => {
        const next = { ...prev };
        delete next.latitude;
        delete next.longitude;
        if (loc.municipio) delete next.municipio;
        if (loc.uf) delete next.uf;
        return next;
      });
    }
  }, [route.params?.selectedLocation]);

  // Coordenadas numéricas para mini preview de mapa
  const parsedLat = parseDecimal(latitude);
  const parsedLng = parseDecimal(longitude);
  const hasValidCoords = isValidLatitude(parsedLat) && isValidLongitude(parsedLng);

  // ─── Ações de Localização ───────────────────────────────────────────────────

  const handleOpenMapPicker = () => {
    navigation.navigate("SelectLocationScreen", {
      initialLatitude: hasValidCoords ? parsedLat : undefined,
      initialLongitude: hasValidCoords ? parsedLng : undefined,
    });
  };

  const handleUseCurrentPosition = async () => {
    setIsGpsLoading(true);
    try {
      const result = await getCurrentPosition();
      if (!result.ok) {
        Alert.alert("Localização indisponível", result.message);
        return;
      }

      setLatitude(formatCoord(result.latitude));
      setLongitude(formatCoord(result.longitude));

      // Reverse geocode para tentar preencher município e UF
      const place = await reverseGeocode(result.latitude, result.longitude);
      if (place) {
        if (place.municipio) setMunicipio(place.municipio);
        if (place.uf) setUf(place.uf);
      }

      setErrors((prev) => {
        const next = { ...prev };
        delete next.latitude;
        delete next.longitude;
        if (place?.municipio) delete next.municipio;
        if (place?.uf) delete next.uf;
        return next;
      });
    } catch {
      Alert.alert("Erro", "Não foi possível obter sua localização no momento.");
    } finally {
      setIsGpsLoading(false);
    }
  };

  // ─── Validação e Submissão ──────────────────────────────────────────────────

  const validate = () => {
    const newErrors: { [key: string]: string } = {};

    if (!nome.trim()) {
      newErrors.nome = "O nome da fazenda é obrigatório";
    }

    const cleanCnpj = onlyDigits(cnpj);
    if (cleanCnpj.length > 0 && cleanCnpj.length !== 14) {
      newErrors.cnpj = "CNPJ deve conter 14 dígitos";
    }

    if (!latitude.trim() || isNaN(parsedLat) || !isValidLatitude(parsedLat)) {
      newErrors.latitude = "Latitude inválida (entre -90 e 90)";
    }

    if (!longitude.trim() || isNaN(parsedLng) || !isValidLongitude(parsedLng)) {
      newErrors.longitude = "Longitude inválida (entre -180 e 180)";
    }

    if (!municipio.trim()) {
      newErrors.municipio = "Município é obrigatório";
    }

    if (!uf.trim()) {
      newErrors.uf = "UF é obrigatória";
    } else if (uf.trim().length !== 2) {
      newErrors.uf = "UF deve ter 2 letras";
    }

    const parsedArea = parseDecimal(areaTotal);
    if (areaTotal.trim() && (isNaN(parsedArea) || parsedArea < 0)) {
      newErrors.areaTotal = "Área inválida";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) {
      Alert.alert(
        "Atenção",
        "Por favor, verifique os campos destacados antes de salvar."
      );
      return;
    }

    setIsSubmitting(true);
    try {
      // Define solo e cultivo final
      let finalSolo: string | undefined = undefined;
      if (soloSelected === OUTRO) {
        finalSolo = customSolo.trim() || undefined;
      } else if (soloSelected) {
        finalSolo = soloSelected;
      }

      let finalCultivo: string | undefined = undefined;
      if (cultivoSelected === OUTRO) {
        finalCultivo = customCultivo.trim() || undefined;
      } else if (cultivoSelected) {
        finalCultivo = cultivoSelected;
      }

      const parsedArea = areaTotal.trim() ? parseDecimal(areaTotal) : null;

      const farmInput = {
        nome: nome.trim(),
        latitude: parsedLat,
        longitude: parsedLng,
        municipio: municipio.trim(),
        uf: uf.trim().toUpperCase(),
        cnpj: onlyDigits(cnpj) || null,
        areaTotal: parsedArea && !isNaN(parsedArea) ? parsedArea : null,
        soloPredominante: finalSolo || null,
        cultivoPredominante: finalCultivo || null,
      };

      if (isEditMode && farmToEdit) {
        await updateFarm(farmToEdit.id, farmInput);
        Alert.alert("Sucesso", "Fazenda atualizada com sucesso!", [
          { text: "OK", onPress: () => navigation.goBack() },
        ]);
      } else {
        await createFarm(farmInput);
        Alert.alert("Sucesso", "Fazenda cadastrada com sucesso!", [
          { text: "OK", onPress: () => navigation.goBack() },
        ]);
      }
    } catch (error: any) {
      Alert.alert(
        "Erro ao salvar fazenda",
        error.message || "Verifique sua conexão e tente novamente."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {/* ─── Header ───────────────────────────────────────────────────────────── */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          accessibilityLabel="Voltar"
        >
          <Ionicons name="arrow-back" size={24} color={palette.foreground} />
        </TouchableOpacity>
        <View style={styles.headerTitles}>
          <Text style={styles.headerTitle}>
            {isEditMode ? "Editar Fazenda" : "Nova Fazenda"}
          </Text>
          <Text style={styles.headerSubtitle}>
            Preencha os dados da propriedade
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 90 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ─── Seção 1: Identificação ────────────────────────────────────────── */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Identificação</Text>

          {/* Nome */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>
              Nome da fazenda <Text style={styles.requiredMark}>*</Text>
            </Text>
            <TextInput
              style={[styles.input, errors.nome ? styles.inputError : null]}
              value={nome}
              onChangeText={(text) => {
                setNome(text);
                if (errors.nome) setErrors((prev) => ({ ...prev, nome: "" }));
              }}
              placeholder="Ex.: Fazenda Santa Clara"
              placeholderTextColor={palette.mutedForeground}
            />
            {errors.nome ? (
              <Text style={styles.errorText}>{errors.nome}</Text>
            ) : null}
          </View>

          {/* CNPJ */}
          <View style={styles.inputGroup}>
            <View style={styles.labelRow}>
              <Text style={styles.inputLabel}>CNPJ</Text>
              <Text style={styles.optionalBadge}>(opcional)</Text>
            </View>
            <TextInput
              style={[styles.input, errors.cnpj ? styles.inputError : null]}
              value={cnpj}
              onChangeText={(text) => {
                setCnpj(maskCnpj(text));
                if (errors.cnpj) setErrors((prev) => ({ ...prev, cnpj: "" }));
              }}
              placeholder="00.000.000/0000-00"
              placeholderTextColor={palette.mutedForeground}
              keyboardType="numeric"
              maxLength={18}
            />
            {errors.cnpj ? (
              <Text style={styles.errorText}>{errors.cnpj}</Text>
            ) : null}
          </View>
        </View>

        {/* ─── Seção 2: Localização ──────────────────────────────────────────── */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Localização</Text>

          {/* Prévia do Mapa */}
          <View style={styles.mapPreviewContainer}>
            {hasValidCoords ? (
              <MapView
                style={StyleSheet.absoluteFill}
                provider={PROVIDER_GOOGLE}
                scrollEnabled={false}
                zoomEnabled={false}
                mapType="satellite"
                pointerEvents="none"
                region={{
                  latitude: parsedLat,
                  longitude: parsedLng,
                  latitudeDelta: 0.015,
                  longitudeDelta: 0.015,
                }}
              >
                <Marker
                  coordinate={{ latitude: parsedLat, longitude: parsedLng }}
                  pinColor={palette.accent}
                />
              </MapView>
            ) : (
              <View style={styles.mapPlaceholder}>
                <Ionicons
                  name="map-outline"
                  size={36}
                  color={palette.mutedForeground}
                />
                <Text style={styles.mapPlaceholderText}>
                  Nenhum ponto selecionado no mapa
                </Text>
              </View>
            )}

            {/* Marcador flutuante de destaque */}
            {hasValidCoords && (
              <View style={styles.pinOverlay}>
                <View style={styles.pinBubble}>
                  <Ionicons name="location" size={20} color={palette.card} />
                </View>
              </View>
            )}
          </View>

          {/* Botões de Ação do Mapa */}
          <View style={styles.mapActionsGrid}>
            <TouchableOpacity
              style={styles.mapActionPrimary}
              onPress={handleOpenMapPicker}
              activeOpacity={0.8}
            >
              <Ionicons
                name="map-outline"
                size={18}
                color={palette.primaryForeground}
              />
              <Text style={styles.mapActionPrimaryText}>Selecionar no mapa</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.mapActionSecondary}
              onPress={handleUseCurrentPosition}
              disabled={isGpsLoading}
              activeOpacity={0.8}
            >
              {isGpsLoading ? (
                <ActivityIndicator size="small" color={palette.secondaryForeground} />
              ) : (
                <>
                  <Ionicons
                    name="navigate-outline"
                    size={18}
                    color={palette.secondaryForeground}
                  />
                  <Text style={styles.mapActionSecondaryText}>
                    Usar minha localização
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* Latitude e Longitude Manuais */}
          <View style={styles.coordsGrid}>
            <View style={styles.coordsCol}>
              <Text style={styles.inputLabel}>
                Latitude <Text style={styles.requiredMark}>*</Text>
              </Text>
              <TextInput
                style={[styles.input, errors.latitude ? styles.inputError : null]}
                value={latitude}
                onChangeText={(t) => {
                  setLatitude(sanitizeDecimalInput(t, true));
                  if (errors.latitude)
                    setErrors((prev) => ({ ...prev, latitude: "" }));
                }}
                placeholder="-12,5483"
                placeholderTextColor={palette.mutedForeground}
                keyboardType="numeric"
              />
              {errors.latitude ? (
                <Text style={styles.errorText}>{errors.latitude}</Text>
              ) : null}
            </View>

            <View style={styles.coordsCol}>
              <Text style={styles.inputLabel}>
                Longitude <Text style={styles.requiredMark}>*</Text>
              </Text>
              <TextInput
                style={[
                  styles.input,
                  errors.longitude ? styles.inputError : null,
                ]}
                value={longitude}
                onChangeText={(t) => {
                  setLongitude(sanitizeDecimalInput(t, true));
                  if (errors.longitude)
                    setErrors((prev) => ({ ...prev, longitude: "" }));
                }}
                placeholder="-55,7131"
                placeholderTextColor={palette.mutedForeground}
                keyboardType="numeric"
              />
              {errors.longitude ? (
                <Text style={styles.errorText}>{errors.longitude}</Text>
              ) : null}
            </View>
          </View>

          {/* Município e UF */}
          <View style={styles.municipioUfGrid}>
            <View style={styles.municipioCol}>
              <Text style={styles.inputLabel}>
                Município <Text style={styles.requiredMark}>*</Text>
              </Text>
              <TextInput
                style={[
                  styles.input,
                  errors.municipio ? styles.inputError : null,
                ]}
                value={municipio}
                onChangeText={(t) => {
                  setMunicipio(t);
                  if (errors.municipio)
                    setErrors((prev) => ({ ...prev, municipio: "" }));
                }}
                placeholder="Ex.: Sorriso"
                placeholderTextColor={palette.mutedForeground}
              />
              {errors.municipio ? (
                <Text style={styles.errorText}>{errors.municipio}</Text>
              ) : null}
            </View>

            <View style={styles.ufCol}>
              <Text style={styles.inputLabel}>
                UF <Text style={styles.requiredMark}>*</Text>
              </Text>
              <TouchableOpacity
                style={[styles.input, styles.ufSelector, errors.uf ? styles.inputError : null]}
                onPress={() => setIsUfModalOpen(true)}
                activeOpacity={0.8}
              >
                <Text
                  style={
                    uf
                      ? styles.ufSelectedText
                      : styles.ufPlaceholderText
                  }
                >
                  {uf || "UF"}
                </Text>
                <Ionicons
                  name="chevron-down"
                  size={16}
                  color={palette.mutedForeground}
                />
              </TouchableOpacity>
              {errors.uf ? <Text style={styles.errorText}>{errors.uf}</Text> : null}
            </View>
          </View>

          <View style={styles.autoLocationTip}>
            <Ionicons
              name="information-circle-outline"
              size={16}
              color={palette.mutedForeground}
            />
            <Text style={styles.autoLocationTipText}>
              Município e UF são preenchidos automaticamente pelo ponto no mapa.
            </Text>
          </View>
        </View>

        {/* ─── Seção 3: Características ──────────────────────────────────────── */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Características</Text>

          {/* Área Total */}
          <View style={styles.inputGroup}>
            <View style={styles.labelRow}>
              <Text style={styles.inputLabel}>Área total</Text>
              <Text style={styles.optionalBadge}>(opcional)</Text>
            </View>
            <View
              style={[
                styles.areaInputWrapper,
                errors.areaTotal ? styles.inputError : null,
              ]}
            >
              <TextInput
                style={styles.areaInput}
                value={areaTotal}
                onChangeText={(t) => {
                  setAreaTotal(sanitizeDecimalInput(t, false));
                  if (errors.areaTotal)
                    setErrors((prev) => ({ ...prev, areaTotal: "" }));
                }}
                placeholder="0,00"
                placeholderTextColor={palette.mutedForeground}
                keyboardType="numeric"
              />
              <View style={styles.unitBadge}>
                <Text style={styles.unitBadgeText}>ha</Text>
              </View>
            </View>
            {errors.areaTotal ? (
              <Text style={styles.errorText}>{errors.areaTotal}</Text>
            ) : null}
          </View>

          {/* Solo Predominante */}
          <View style={styles.chipSection}>
            <Text style={styles.inputLabel}>Solo predominante</Text>
            <View style={styles.chipsContainer}>
              {SOLOS.map((soil) => {
                const isSelected = soloSelected === soil;
                return (
                  <TouchableOpacity
                    key={soil}
                    style={[
                      styles.chip,
                      isSelected ? styles.chipSelected : styles.chipUnselected,
                    ]}
                    onPress={() => {
                      setSoloSelected(isSelected ? "" : soil);
                    }}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        isSelected
                          ? styles.chipTextSelected
                          : styles.chipTextUnselected,
                      ]}
                    >
                      {soil}
                    </Text>
                  </TouchableOpacity>
                );
              })}
              <TouchableOpacity
                style={[
                  styles.chip,
                  soloSelected === OUTRO
                    ? styles.chipSelected
                    : styles.chipUnselected,
                ]}
                onPress={() => {
                  setSoloSelected(soloSelected === OUTRO ? "" : OUTRO);
                }}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.chipText,
                    soloSelected === OUTRO
                      ? styles.chipTextSelected
                      : styles.chipTextUnselected,
                  ]}
                >
                  Outro
                </Text>
              </TouchableOpacity>
            </View>

            {soloSelected === OUTRO && (
              <TextInput
                style={[styles.input, styles.customChipInput]}
                value={customSolo}
                onChangeText={setCustomSolo}
                placeholder="Especifique o tipo de solo"
                placeholderTextColor={palette.mutedForeground}
              />
            )}
          </View>

          {/* Cultivo Predominante */}
          <View style={styles.chipSection}>
            <Text style={styles.inputLabel}>Cultivo predominante</Text>
            <View style={styles.chipsContainer}>
              {CULTIVOS.map((crop) => {
                const isSelected = cultivoSelected === crop;
                return (
                  <TouchableOpacity
                    key={crop}
                    style={[
                      styles.chip,
                      isSelected ? styles.chipSelected : styles.chipUnselected,
                    ]}
                    onPress={() => {
                      setCultivoSelected(isSelected ? "" : crop);
                    }}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        isSelected
                          ? styles.chipTextSelected
                          : styles.chipTextUnselected,
                      ]}
                    >
                      {crop}
                    </Text>
                  </TouchableOpacity>
                );
              })}
              <TouchableOpacity
                style={[
                  styles.chip,
                  cultivoSelected === OUTRO
                    ? styles.chipSelected
                    : styles.chipUnselected,
                ]}
                onPress={() => {
                  setCultivoSelected(cultivoSelected === OUTRO ? "" : OUTRO);
                }}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.chipText,
                    cultivoSelected === OUTRO
                      ? styles.chipTextSelected
                      : styles.chipTextUnselected,
                  ]}
                >
                  Outro
                </Text>
              </TouchableOpacity>
            </View>

            {cultivoSelected === OUTRO && (
              <TextInput
                style={[styles.input, styles.customChipInput]}
                value={customCultivo}
                onChangeText={setCustomCultivo}
                placeholder="Especifique a cultura predominante"
                placeholderTextColor={palette.mutedForeground}
              />
            )}
          </View>
        </View>
      </ScrollView>

      {/* ─── Barra Inferior Fixa ────────────────────────────────────────────── */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
        <TouchableOpacity
          style={styles.submitButton}
          onPress={handleSave}
          disabled={isSubmitting}
          activeOpacity={0.85}
        >
          {isSubmitting ? (
            <ActivityIndicator size="small" color={palette.primaryForeground} />
          ) : (
            <>
              <Ionicons
                name="checkmark-outline"
                size={22}
                color={palette.primaryForeground}
              />
              <Text style={styles.submitButtonText}>
                {isEditMode ? "Salvar alterações" : "Cadastrar fazenda"}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* ─── Modal seletor de UF ─────────────────────────────────────────────── */}
      <Modal
        visible={isUfModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setIsUfModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalContainer,
              { paddingBottom: insets.bottom + 16 },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Selecione o Estado (UF)</Text>
              <TouchableOpacity
                onPress={() => setIsUfModalOpen(false)}
                style={styles.modalCloseBtn}
              >
                <Ionicons name="close" size={22} color={palette.foreground} />
              </TouchableOpacity>
            </View>

            <FlatList
              data={UFS as unknown as string[]}
              keyExtractor={(item) => item}
              numColumns={4}
              contentContainerStyle={styles.ufGridContent}
              renderItem={({ item }) => {
                const isSelected = uf === item;
                return (
                  <TouchableOpacity
                    style={[
                      styles.ufGridItem,
                      isSelected && styles.ufGridItemSelected,
                    ]}
                    onPress={() => {
                      setUf(item);
                      if (errors.uf) setErrors((prev) => ({ ...prev, uf: "" }));
                      setIsUfModalOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.ufGridItemText,
                        isSelected && styles.ufGridItemTextSelected,
                      ]}
                    >
                      {item}
                    </Text>
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 16,
    gap: 12,
    backgroundColor: palette.background,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: palette.card,
    alignItems: "center",
    justifyContent: "center",
    ...shadowSoft,
  },
  headerTitles: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: palette.foreground,
  },
  headerSubtitle: {
    fontSize: 13,
    color: palette.mutedForeground,
    marginTop: 2,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    gap: 16,
  },

  // Card
  card: {
    backgroundColor: palette.card,
    borderRadius: radius.card,
    padding: 18,
    ...shadowCard,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: palette.foreground,
    marginBottom: 14,
  },

  // Inputs
  inputGroup: {
    marginBottom: 14,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: palette.foreground,
    marginBottom: 6,
  },
  requiredMark: {
    color: palette.destructive,
  },
  optionalBadge: {
    fontSize: 12,
    color: palette.mutedForeground,
  },
  input: {
    height: 48,
    backgroundColor: palette.input,
    borderRadius: radius.control,
    paddingHorizontal: 14,
    fontSize: 15,
    color: palette.foreground,
    borderWidth: 1,
    borderColor: "transparent",
  },
  inputError: {
    borderColor: palette.destructive,
  },
  errorText: {
    fontSize: 12,
    color: palette.destructive,
    marginTop: 4,
    marginLeft: 2,
  },

  // Mapa
  mapPreviewContainer: {
    height: 160,
    borderRadius: radius.control,
    overflow: "hidden",
    backgroundColor: palette.secondaryForeground,
    marginBottom: 12,
    position: "relative",
  },
  mapPlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.muted,
    gap: 8,
  },
  mapPlaceholderText: {
    fontSize: 13,
    color: palette.mutedForeground,
  },
  pinOverlay: {
    position: "absolute",
    top: "50%",
    left: "50%",
    marginTop: -18,
    marginLeft: -18,
  },
  pinBubble: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: palette.accent,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: palette.card,
    ...shadowSoft,
  },
  mapActionsGrid: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 14,
  },
  mapActionPrimary: {
    flex: 1,
    height: 46,
    borderRadius: radius.control,
    backgroundColor: palette.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  mapActionPrimaryText: {
    fontSize: 13,
    fontWeight: "600",
    color: palette.primaryForeground,
  },
  mapActionSecondary: {
    flex: 1,
    height: 46,
    borderRadius: radius.control,
    backgroundColor: palette.secondary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  mapActionSecondaryText: {
    fontSize: 13,
    fontWeight: "600",
    color: palette.secondaryForeground,
  },

  // Coords Grid
  coordsGrid: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 14,
  },
  coordsCol: {
    flex: 1,
  },

  // Município e UF Grid
  municipioUfGrid: {
    flexDirection: "row",
    gap: 12,
  },
  municipioCol: {
    flex: 2,
  },
  ufCol: {
    flex: 1,
  },
  ufSelector: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  ufSelectedText: {
    fontSize: 15,
    fontWeight: "600",
    color: palette.foreground,
  },
  ufPlaceholderText: {
    fontSize: 15,
    color: palette.mutedForeground,
  },

  autoLocationTip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
  },
  autoLocationTipText: {
    flex: 1,
    fontSize: 12,
    color: palette.mutedForeground,
    lineHeight: 16,
  },

  // Área Input com Badge
  areaInputWrapper: {
    height: 48,
    backgroundColor: palette.input,
    borderRadius: radius.control,
    paddingLeft: 14,
    paddingRight: 8,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "transparent",
  },
  areaInput: {
    flex: 1,
    fontSize: 15,
    color: palette.foreground,
  },
  unitBadge: {
    backgroundColor: "rgba(212, 163, 115, 0.18)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  unitBadgeText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#8a6a43",
  },

  // Chips
  chipSection: {
    marginTop: 14,
  },
  chipsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 6,
  },
  chip: {
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 19,
    justifyContent: "center",
    alignItems: "center",
  },
  chipSelected: {
    backgroundColor: palette.primary,
  },
  chipUnselected: {
    backgroundColor: palette.secondary,
  },
  chipText: {
    fontSize: 13,
  },
  chipTextSelected: {
    fontWeight: "700",
    color: palette.primaryForeground,
  },
  chipTextUnselected: {
    fontWeight: "500",
    color: palette.secondaryForeground,
  },
  customChipInput: {
    marginTop: 10,
  },

  // Barra Inferior Fixa
  bottomBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: palette.card,
    borderTopWidth: 1,
    borderColor: palette.border,
    paddingHorizontal: 20,
    paddingTop: 12,
    ...shadowSoft,
  },
  submitButton: {
    height: 52,
    backgroundColor: palette.primary,
    borderRadius: radius.control,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    ...shadowSoft,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: palette.primaryForeground,
  },

  // Modal UF
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  modalContainer: {
    backgroundColor: palette.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 16,
    maxHeight: "75%",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: palette.foreground,
  },
  modalCloseBtn: {
    padding: 6,
  },
  ufGridContent: {
    paddingBottom: 20,
    gap: 10,
  },
  ufGridItem: {
    flex: 1,
    margin: 4,
    height: 48,
    borderRadius: radius.control,
    backgroundColor: palette.muted,
    alignItems: "center",
    justifyContent: "center",
  },
  ufGridItemSelected: {
    backgroundColor: palette.primary,
  },
  ufGridItemText: {
    fontSize: 15,
    fontWeight: "600",
    color: palette.foreground,
  },
  ufGridItemTextSelected: {
    color: palette.primaryForeground,
  },
});
