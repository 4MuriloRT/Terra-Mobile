// src/pages/Talhoes/AddTalhaoScreen.tsx
import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RootStackParamList } from "../../screens/Types";
import { createTalhao, updateTalhao } from "../../services/api";
import { localTalhoes } from "../../services/offlineStorage";
import { palette, radius, shadowCard, shadowSoft } from "../../theme/tokens";
import { sanitizeDecimalInput, parseDecimal, formatNumber } from "../Fazendas/farmUtils";

type NavigationProp = StackNavigationProp<RootStackParamList>;
type RouteType = RouteProp<RootStackParamList, "AddTalhaoScreen">;

export default function AddTalhaoScreen() {
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<RouteType>();
  const insets = useSafeAreaInsets();
  const { fazendaId, talhao } = route.params;

  const isEditing = !!talhao;

  const [nome, setNome] = useState(talhao?.nome || "");
  const [areaHa, setAreaHa] = useState(talhao?.areaHa ? formatNumber(talhao.areaHa) : "");
  const [observacao, setObservacao] = useState(talhao?.observacao || "");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  const validate = () => {
    const errs: { [key: string]: string } = {};
    if (!nome.trim()) errs.nome = "Nome do talhão é obrigatório";
    const parsedArea = parseDecimal(areaHa);
    if (!areaHa.trim() || isNaN(parsedArea) || parsedArea <= 0) {
      errs.areaHa = "Informe uma área válida maior que zero";
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) {
      Alert.alert("Atenção", "Preencha os campos obrigatórios corretamente.");
      return;
    }

    setIsSubmitting(true);
    const parsedArea = parseDecimal(areaHa);

    const payload = {
      idFazenda: fazendaId,
      nome: nome.trim(),
      areaHa: parsedArea,
      observacao: observacao.trim() || undefined,
    };

    try {
      if (isEditing && talhao) {
        const updated = await updateTalhao(talhao.id, payload);
        await localTalhoes.upsert({ ...updated, ativo: true });
        Alert.alert("Sucesso", "Talhão atualizado com sucesso!", [
          { text: "OK", onPress: () => navigation.goBack() },
        ]);
      } else {
        const created = await createTalhao(payload);
        await localTalhoes.upsert({ ...created, ativo: true });
        Alert.alert("Sucesso", "Talhão cadastrado com sucesso!", [
          { text: "OK", onPress: () => navigation.goBack() },
        ]);
      }
    } catch (err: any) {
      if (err?.status === 403) {
        Alert.alert(
          "Recurso Premium",
          "O cadastro de talhões requer um plano Premium no Terra Manager."
        );
      } else {
        Alert.alert("Erro ao salvar", err?.message || "Verifique sua conexão.");
      }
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
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={22} color={palette.foreground} />
        </TouchableOpacity>
        <View style={styles.headerTitles}>
          <Text style={styles.headerTitle}>
            {isEditing ? "Editar Talhão" : "Novo Talhão"}
          </Text>
          <Text style={styles.headerSubtitle}>
            Defina os dados da parcela de cultivo
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 90 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Dados Principais</Text>

          {/* Nome */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>
              Identificação do Talhão <Text style={styles.requiredMark}>*</Text>
            </Text>
            <TextInput
              style={[styles.input, errors.nome ? styles.inputError : null]}
              placeholder="Ex.: Talhão Norte 1, Pivô 02..."
              placeholderTextColor={palette.mutedForeground}
              value={nome}
              onChangeText={(t) => {
                setNome(t);
                if (errors.nome) setErrors((prev) => ({ ...prev, nome: "" }));
              }}
            />
            {errors.nome && <Text style={styles.errorText}>{errors.nome}</Text>}
          </View>

          {/* Área */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>
              Área do Talhão <Text style={styles.requiredMark}>*</Text>
            </Text>
            <View style={[styles.areaInputWrapper, errors.areaHa ? styles.inputError : null]}>
              <TextInput
                style={styles.areaInput}
                placeholder="0,00"
                placeholderTextColor={palette.mutedForeground}
                value={areaHa}
                onChangeText={(t) => {
                  setAreaHa(sanitizeDecimalInput(t, false));
                  if (errors.areaHa) setErrors((prev) => ({ ...prev, areaHa: "" }));
                }}
                keyboardType="numeric"
              />
              <View style={styles.unitBadge}>
                <Text style={styles.unitBadgeText}>ha</Text>
              </View>
            </View>
            {errors.areaHa && <Text style={styles.errorText}>{errors.areaHa}</Text>}
          </View>

          {/* Observações */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Observações (opcional)</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Ex.: Solo corrigido em 2024, pivô central instalado..."
              placeholderTextColor={palette.mutedForeground}
              value={observacao}
              onChangeText={setObservacao}
              multiline
              numberOfLines={4}
            />
          </View>
        </View>
      </ScrollView>

      {/* ─── Botão Fixo Inferior ─────────────────────────────────────────────── */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
        <TouchableOpacity
          style={styles.submitBtn}
          onPress={handleSave}
          disabled={isSubmitting}
          activeOpacity={0.85}
        >
          {isSubmitting ? (
            <ActivityIndicator size="small" color={palette.primaryForeground} />
          ) : (
            <>
              <Ionicons name="checkmark-outline" size={22} color={palette.primaryForeground} />
              <Text style={styles.submitBtnText}>
                {isEditing ? "Salvar alterações" : "Cadastrar talhão"}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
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
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: palette.card,
    alignItems: "center",
    justifyContent: "center",
    ...shadowSoft,
  },
  headerTitles: { flex: 1 },
  headerTitle: { fontSize: 22, fontWeight: "700", color: palette.foreground },
  headerSubtitle: { fontSize: 13, color: palette.mutedForeground, marginTop: 2 },
  scrollContent: { paddingHorizontal: 20, paddingTop: 8, gap: 16 },
  card: {
    backgroundColor: palette.card,
    borderRadius: radius.card,
    padding: 18,
    ...shadowCard,
  },
  cardTitle: { fontSize: 16, fontWeight: "700", color: palette.foreground, marginBottom: 14 },
  inputGroup: { marginBottom: 14 },
  inputLabel: { fontSize: 14, fontWeight: "600", color: palette.foreground, marginBottom: 6 },
  requiredMark: { color: palette.destructive },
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
  inputError: { borderColor: palette.destructive },
  errorText: { fontSize: 12, color: palette.destructive, marginTop: 4, marginLeft: 2 },
  textArea: { minHeight: 90, textAlignVertical: "top", paddingTop: 12 },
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
  areaInput: { flex: 1, fontSize: 15, color: palette.foreground },
  unitBadge: {
    backgroundColor: "rgba(212, 163, 115, 0.18)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  unitBadgeText: { fontSize: 12, fontWeight: "700", color: "#8a6a43" },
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
  submitBtn: {
    height: 52,
    backgroundColor: palette.primary,
    borderRadius: radius.control,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    ...shadowSoft,
  },
  submitBtnText: { fontSize: 16, fontWeight: "700", color: palette.primaryForeground },
});
