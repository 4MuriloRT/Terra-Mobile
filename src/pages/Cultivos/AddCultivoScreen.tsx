import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  Platform,
  KeyboardAvoidingView,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute, RouteProp, useFocusEffect } from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  RootStackParamList,
  Fornecedor,
  Praga,
  TipoPlanta,
  TipoSolo,
} from "../../screens/Types";
import { colors } from "../../components/Colors";
import {
  createCultivar,
  updateCultivar,
  createPraga,
  fetchFornecedores,
  fetchPragas,
} from "../../services/api";
import {
  FormSection,
  FormRow,
  FormColumn,
  FormInput,
  SelectField,
  SegmentedField,
} from "../../components/FormFields";
import {
  maskDate,
  isoToBrDate,
  brDateToISO,
  isValidBrDate,
  compareBrDates,
  parseNumber,
  numberToInput,
  isBlank,
  toInt,
  validateNumber,
  NumberRule,
} from "../../utils/formUtils";

type NavigationProp = StackNavigationProp<
  RootStackParamList,
  "AddCultivoScreen"
>;
type AddCultivoScreenRouteProp = RouteProp<
  RootStackParamList,
  "AddCultivoScreen"
>;

// --- OPÇÕES PARA OS SELETORES ---
const tipoPlantaOptions = [
  { label: "Soja", value: "SOJA" },
  { label: "Milho", value: "MILHO" },
  { label: "Feijão", value: "FEIJAO" },
  { label: "Arroz", value: "ARROZ" },
  { label: "Café", value: "CAFE" },
  { label: "Algodão", value: "ALGODAO" },
  { label: "Banana", value: "BANANA" },
  { label: "Laranja", value: "LARANJA" },
];

const tipoSoloOptions = [
  { label: "Arenoso", value: "ARENOSO" },
  { label: "Argiloso", value: "ARGILOSO" },
  { label: "Siltoso", value: "SILTOSO" },
  { label: "Misto", value: "MISTO" },
  { label: "Humífero", value: "HUMIFERO" },
  { label: "Calcário", value: "CALCARIO" },
  { label: "Gleissolo", value: "GLEISSOLO" },
  { label: "Latossolo", value: "LATOSSOLO" },
  { label: "Cambissolo", value: "CAMBISSOLO" },
  { label: "Organossolo", value: "ORGANOSSOLO" },
  { label: "Neossolo", value: "NEOSSOLO" },
  { label: "Planossolo", value: "PLANOSSOLO" },
  { label: "Vertissolo", value: "VERTISSOLO" },
];

type PragaMode = "none" | "existing" | "new";

const pragaModeOptions: { label: string; value: PragaMode }[] = [
  { label: "Nenhuma", value: "none" },
  { label: "Existente", value: "existing" },
  { label: "Nova", value: "new" },
];

export default function AddCultivoScreen() {
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<AddCultivoScreenRouteProp>();
  const cultivarToEdit = route.params?.cultivar;
  const isEditMode = !!cultivarToEdit;

  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // --- Estados do formulário ---
  const [nomeCientifico, setNomeCientifico] = useState("");
  const [nomePopular, setNomePopular] = useState("");
  const [tipoPlanta, setTipoPlanta] = useState("");
  const [tipoSolo, setTipoSolo] = useState("");
  const [phSolo, setPhSolo] = useState("");
  const [dataPlantioInicio, setDataPlantioInicio] = useState("");
  const [dataPlantioFim, setDataPlantioFim] = useState("");
  const [periodoDias, setPeriodoDias] = useState("");
  const [mmAgua, setMmAgua] = useState("");
  const [aduboNitrogenio, setAduboNitrogenio] = useState("");
  const [aduboFosforo, setAduboFosforo] = useState("");
  const [aduboPotassio, setAduboPotassio] = useState("");
  const [aduboCalcio, setAduboCalcio] = useState("");
  const [aduboMagnesio, setAduboMagnesio] = useState("");
  const [tempoCicloDias, setTempoCicloDias] = useState("");
  const [densidadePlantio, setDensidadePlantio] = useState("");
  const [densidadeColheita, setDensidadeColheita] = useState("");
  const [observacao, setObservacao] = useState("");

  // --- Relacionamentos: Fornecedor e Praga ---
  const [idFornecedor, setIdFornecedor] = useState("");
  const [pragaMode, setPragaMode] = useState<PragaMode>("none");
  const [idPraga, setIdPraga] = useState("");
  const [novaPragaCientifico, setNovaPragaCientifico] = useState("");
  const [novaPragaComum, setNovaPragaComum] = useState("");
  const [novaPragaDescricao, setNovaPragaDescricao] = useState("");
  const [fornecedores, setFornecedores] = useState<Fornecedor[]>([]);
  const [pragas, setPragas] = useState<Praga[]>([]);
  const [loadingRefs, setLoadingRefs] = useState(true);

  useEffect(() => {
    if (isEditMode && cultivarToEdit) {
      setNomeCientifico(cultivarToEdit.nomeCientifico || "");
      setNomePopular(cultivarToEdit.nomePopular || "");
      setTipoPlanta(cultivarToEdit.tipoPlanta || "");
      setTipoSolo(cultivarToEdit.tipoSolo || "");
      setPhSolo(numberToInput(cultivarToEdit.phSolo));
      setDataPlantioInicio(isoToBrDate(cultivarToEdit.dataPlantioInicio));
      setDataPlantioFim(isoToBrDate(cultivarToEdit.dataPlantioFim));
      setPeriodoDias(numberToInput(cultivarToEdit.periodoDias));
      setMmAgua(numberToInput(cultivarToEdit.mmAgua));
      setAduboNitrogenio(numberToInput(cultivarToEdit.aduboNitrogenio));
      setAduboFosforo(numberToInput(cultivarToEdit.aduboFosforo));
      setAduboPotassio(numberToInput(cultivarToEdit.aduboPotassio));
      setAduboCalcio(numberToInput(cultivarToEdit.aduboCalcio));
      setAduboMagnesio(numberToInput(cultivarToEdit.aduboMagnesio));
      setTempoCicloDias(numberToInput(cultivarToEdit.tempoCicloDias));
      setDensidadePlantio(numberToInput(cultivarToEdit.densidadePlantio));
      setDensidadeColheita(numberToInput(cultivarToEdit.densidadeColheita));
      setObservacao(cultivarToEdit.observacao || "");
      // O back-end devolve os objetos aninhados (não os ids soltos).
      if (cultivarToEdit.fornecedor?.id) setIdFornecedor(String(cultivarToEdit.fornecedor.id));
      if (cultivarToEdit.praga?.id) {
        setPragaMode("existing");
        setIdPraga(String(cultivarToEdit.praga.id));
      }
    }
  }, [isEditMode, cultivarToEdit]);

  // Recarrega ao voltar de "Cadastrar fornecedor".
  const loadRefs = useCallback(async () => {
    setLoadingRefs(true);
    const [forn, prag] = await Promise.allSettled([fetchFornecedores(), fetchPragas()]);
    if (forn.status === "fulfilled") setFornecedores(forn.value?.data ?? []);
    if (prag.status === "fulfilled") setPragas(prag.value?.data ?? []);
    setLoadingRefs(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadRefs();
    }, [loadRefs])
  );

  const fornecedorOptions = useMemo(() => {
    const list = fornecedores.map((f) => ({
      label: f.nomeFantasia || f.razaoSocial,
      value: String(f.id),
    }));
    // Garante o rótulo do fornecedor já vinculado mesmo que não venha na lista.
    const linked = cultivarToEdit?.fornecedor;
    if (linked && !list.some((o) => o.value === String(linked.id))) {
      list.unshift({ label: linked.nomeFantasia || linked.razaoSocial, value: String(linked.id) });
    }
    return list;
  }, [fornecedores, cultivarToEdit]);

  const pragaOptions = useMemo(() => {
    const toOption = (p: Praga) => ({
      label: `${p.nomeComum} (${p.nomeCientifico})`,
      value: String(p.id),
    });
    const list = pragas.map(toOption);
    const linked = cultivarToEdit?.praga;
    if (linked && !list.some((o) => o.value === String(linked.id))) list.unshift(toOption(linked));
    return list;
  }, [pragas, cultivarToEdit]);

  // --- Helpers de formulário ---
  const clearError = (key: string) =>
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const { [key]: _removed, ...rest } = prev;
      return rest;
    });

  /** Atualiza o campo e remove o erro dele assim que o usuário volta a digitar. */
  const bind = (key: string, setter: (v: string) => void) => (value: string) => {
    setter(value);
    clearError(key);
  };

  const validate = (): boolean => {
    const e: Record<string, string> = {};

    const requireText = (key: string, value: string, label: string) => {
      if (isBlank(value)) e[key] = `Informe ${label}.`;
    };

    const checkNumber = (key: string, text: string, rule: NumberRule) => {
      const message = validateNumber(text, rule);
      if (message) e[key] = message;
    };

    requireText("nomeCientifico", nomeCientifico, "o nome científico");
    requireText("nomePopular", nomePopular, "o nome popular");
    if (!tipoPlanta) e.tipoPlanta = "Selecione o tipo de planta.";
    if (!tipoSolo) e.tipoSolo = "Selecione o tipo de solo.";

    // Datas: obrigatórias, reais (sem 31/02) e fim ≥ início.
    if (!isValidBrDate(dataPlantioInicio)) e.dataPlantioInicio = "Data inválida (DD/MM/AAAA).";
    if (!isValidBrDate(dataPlantioFim)) e.dataPlantioFim = "Data inválida (DD/MM/AAAA).";
    if (!e.dataPlantioInicio && !e.dataPlantioFim && compareBrDates(dataPlantioFim, dataPlantioInicio) < 0) {
      e.dataPlantioFim = "O fim não pode ser anterior ao início.";
    }

    checkNumber("tempoCicloDias", tempoCicloDias, { label: "o ciclo total", required: true, min: 0, exclusiveMin: true, integer: true });
    checkNumber("periodoDias", periodoDias, { label: "a janela de plantio", required: true, min: 0, exclusiveMin: true, integer: true });
    checkNumber("mmAgua", mmAgua, { label: "a água necessária (mm)", required: true, min: 0 });
    checkNumber("phSolo", phSolo, { label: "o pH ideal", required: true, min: 0, max: 14 });
    checkNumber("aduboNitrogenio", aduboNitrogenio, { label: "N", required: true, min: 0 });
    checkNumber("aduboFosforo", aduboFosforo, { label: "P", required: true, min: 0 });
    checkNumber("aduboPotassio", aduboPotassio, { label: "K", required: true, min: 0 });
    checkNumber("aduboCalcio", aduboCalcio, { label: "Ca", min: 0 });
    checkNumber("aduboMagnesio", aduboMagnesio, { label: "Mg", min: 0 });
    checkNumber("densidadePlantio", densidadePlantio, { label: "a densidade de plantio", required: true, min: 0, exclusiveMin: true });
    checkNumber("densidadeColheita", densidadeColheita, { label: "a população na colheita", required: true, min: 0, exclusiveMin: true });

    if (pragaMode === "existing" && !idPraga) e.idPraga = "Selecione a praga.";
    if (pragaMode === "new") {
      requireText("novaPragaCientifico", novaPragaCientifico, "o nome científico da praga");
      requireText("novaPragaComum", novaPragaComum, "o nome comum da praga");
      if (novaPragaCientifico.trim().length > 255) e.novaPragaCientifico = "Máximo de 255 caracteres.";
      if (novaPragaComum.trim().length > 255) e.novaPragaComum = "Máximo de 255 caracteres.";
    }

    setErrors(e);
    const messages = Object.values(e);
    if (messages.length > 0) {
      Alert.alert(
        "Revise o formulário",
        messages.length === 1
          ? messages[0]
          : `${messages.length} campos precisam de atenção. Os erros estão destacados em vermelho.`
      );
      return false;
    }
    return true;
  };

  const handleCreateOrUpdate = async () => {
    if (!validate()) return;

    setIsLoading(true);
    try {
      const token = await AsyncStorage.getItem("@TerraManager:token");
      if (!token) throw new Error("Sessão expirada.");

      const num = (text: string) => {
        const v = parseNumber(text);
        return v === undefined || Number.isNaN(v) ? undefined : v;
      };

      const base = {
        nomeCientifico: nomeCientifico.trim(),
        nomePopular: nomePopular.trim(),
        tipoPlanta: tipoPlanta as TipoPlanta,
        tipoSolo: tipoSolo as TipoSolo,
        observacao: observacao.trim() || undefined,
        phSolo: num(phSolo),
        dataPlantioInicio: brDateToISO(dataPlantioInicio) ?? undefined,
        dataPlantioFim: brDateToISO(dataPlantioFim) ?? undefined,
        periodoDias: toInt(num(periodoDias)), // Int no Prisma
        mmAgua: num(mmAgua),
        aduboNitrogenio: num(aduboNitrogenio),
        aduboFosforo: num(aduboFosforo),
        aduboPotassio: num(aduboPotassio),
        aduboCalcio: num(aduboCalcio),
        aduboMagnesio: num(aduboMagnesio),
        tempoCicloDias: toInt(num(tempoCicloDias)), // Int no Prisma
        densidadePlantio: num(densidadePlantio),
        densidadeColheita: num(densidadeColheita),
      };

      if (isEditMode && cultivarToEdit) {
        // PUT genérico: não aceita a praga aninhada → cria a praga antes e envia só o id.
        let idPragaFinal: number | null = null;
        if (pragaMode === "existing") idPragaFinal = Number(idPraga);
        if (pragaMode === "new") {
          const created = await createPraga({
            nomeCientifico: novaPragaCientifico.trim(),
            nomeComum: novaPragaComum.trim(),
            descricao: novaPragaDescricao.trim() || undefined,
          });
          idPragaFinal = created.id;
        }
        await updateCultivar(cultivarToEdit.id, {
          ...base,
          idFornecedor: idFornecedor ? Number(idFornecedor) : null,
          idPraga: idPragaFinal,
        });
        Alert.alert("Sucesso!", "Cultivar atualizado com sucesso.");
      } else {
        await createCultivar({
          ...base,
          idFornecedor: idFornecedor ? Number(idFornecedor) : undefined,
          idPraga: pragaMode === "existing" ? Number(idPraga) : undefined,
          praga:
            pragaMode === "new"
              ? {
                  nomeCientifico: novaPragaCientifico.trim(),
                  nomeComum: novaPragaComum.trim(),
                  descricao: novaPragaDescricao.trim() || undefined,
                }
              : undefined,
        });
        Alert.alert("Sucesso!", "Cultivar cadastrado com sucesso.");
      }
      navigation.goBack();
    } catch (error: any) {
      Alert.alert("Erro ao Salvar", error.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
          >
            <Ionicons name="arrow-back" size={24} color={colors.white} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>
            {isEditMode ? "Editar Cultivar" : "Adicionar Cultivar"}
          </Text>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView
          contentContainerStyle={styles.formContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <FormSection title="Informações Gerais" />
          <FormRow>
            <FormColumn>
              <FormInput
                label="Nome Científico"
                required
                value={nomeCientifico}
                onChangeText={bind("nomeCientifico", setNomeCientifico)}
                placeholder="Ex: Glycine max"
                error={errors.nomeCientifico}
              />
            </FormColumn>
            <FormColumn>
              <FormInput
                label="Nome Popular"
                required
                value={nomePopular}
                onChangeText={bind("nomePopular", setNomePopular)}
                placeholder="Ex: Soja"
                error={errors.nomePopular}
              />
            </FormColumn>
          </FormRow>

          <FormSection title="Especificações da Planta" />
          <FormRow>
            <FormColumn>
              <SelectField
                label="Tipo de Planta"
                required
                value={tipoPlanta}
                onChange={bind("tipoPlanta", setTipoPlanta)}
                options={tipoPlantaOptions}
                error={errors.tipoPlanta}
              />
            </FormColumn>
            <FormColumn>
              <SelectField
                label="Tipo de Solo Ideal"
                required
                value={tipoSolo}
                onChange={bind("tipoSolo", setTipoSolo)}
                options={tipoSoloOptions}
                error={errors.tipoSolo}
              />
            </FormColumn>
          </FormRow>

          <FormSection title="Ciclo e Plantio" />
          <FormRow>
            <FormColumn>
              <FormInput
                label="Início do Plantio"
                required
                value={dataPlantioInicio}
                onChangeText={(text) => bind("dataPlantioInicio", setDataPlantioInicio)(maskDate(text))}
                keyboardType="numeric"
                placeholder="DD/MM/AAAA"
                maxLength={10}
                error={errors.dataPlantioInicio}
              />
            </FormColumn>
            <FormColumn>
              <FormInput
                label="Fim do Plantio"
                required
                value={dataPlantioFim}
                onChangeText={(text) => bind("dataPlantioFim", setDataPlantioFim)(maskDate(text))}
                keyboardType="numeric"
                placeholder="DD/MM/AAAA"
                maxLength={10}
                error={errors.dataPlantioFim}
              />
            </FormColumn>
          </FormRow>
          <FormRow>
            <FormColumn>
              <FormInput
                label="Ciclo Total (dias)"
                required
                value={tempoCicloDias}
                onChangeText={bind("tempoCicloDias", setTempoCicloDias)}
                keyboardType="number-pad"
                placeholder="Ex: 150"
                error={errors.tempoCicloDias}
              />
            </FormColumn>
            <FormColumn>
              <FormInput
                label="Janela de Plantio (dias)"
                required
                value={periodoDias}
                onChangeText={bind("periodoDias", setPeriodoDias)}
                keyboardType="number-pad"
                placeholder="Ex: 120"
                error={errors.periodoDias}
              />
            </FormColumn>
          </FormRow>

          <FormSection title="Necessidades e Adubação" />
          <FormRow>
            <FormColumn>
              <FormInput
                label="Água (mm)"
                required
                value={mmAgua}
                onChangeText={bind("mmAgua", setMmAgua)}
                keyboardType="decimal-pad"
                placeholder="Ex: 800"
                error={errors.mmAgua}
              />
            </FormColumn>
            <FormColumn>
              <FormInput
                label="pH Ideal do Solo"
                required
                value={phSolo}
                onChangeText={bind("phSolo", setPhSolo)}
                keyboardType="decimal-pad"
                placeholder="Ex: 6,5"
                error={errors.phSolo}
              />
            </FormColumn>
          </FormRow>
          <Text style={styles.subSectionTitle}>Adubação (kg/ha)</Text>
          <View style={styles.aduboRow}>
            <View style={styles.aduboColumn}>
              <FormInput
                label="N"
                required
                value={aduboNitrogenio}
                onChangeText={bind("aduboNitrogenio", setAduboNitrogenio)}
                keyboardType="decimal-pad"
                placeholder="kg/ha"
                error={errors.aduboNitrogenio}
              />
            </View>
            <View style={styles.aduboColumn}>
              <FormInput
                label="P"
                required
                value={aduboFosforo}
                onChangeText={bind("aduboFosforo", setAduboFosforo)}
                keyboardType="decimal-pad"
                placeholder="kg/ha"
                error={errors.aduboFosforo}
              />
            </View>
            <View style={styles.aduboColumn}>
              <FormInput
                label="K"
                required
                value={aduboPotassio}
                onChangeText={bind("aduboPotassio", setAduboPotassio)}
                keyboardType="decimal-pad"
                placeholder="kg/ha"
                error={errors.aduboPotassio}
              />
            </View>
            <View style={styles.aduboColumn}>
              <FormInput
                label="Ca"
                value={aduboCalcio}
                onChangeText={bind("aduboCalcio", setAduboCalcio)}
                keyboardType="decimal-pad"
                placeholder="kg/ha"
                error={errors.aduboCalcio}
              />
            </View>
            <View style={styles.aduboColumn}>
              <FormInput
                label="Mg"
                value={aduboMagnesio}
                onChangeText={bind("aduboMagnesio", setAduboMagnesio)}
                keyboardType="decimal-pad"
                placeholder="kg/ha"
                error={errors.aduboMagnesio}
              />
            </View>
          </View>

          <FormSection title="Densidade (plantas/ha)" />
          <FormRow>
            <FormColumn>
              <FormInput
                label="Densidade de Plantio"
                required
                value={densidadePlantio}
                onChangeText={bind("densidadePlantio", setDensidadePlantio)}
                keyboardType="decimal-pad"
                placeholder="Ex: 300000"
                error={errors.densidadePlantio}
              />
            </FormColumn>
            <FormColumn>
              <FormInput
                label="População na Colheita"
                required
                value={densidadeColheita}
                onChangeText={bind("densidadeColheita", setDensidadeColheita)}
                keyboardType="decimal-pad"
                placeholder="Ex: 280000"
                error={errors.densidadeColheita}
              />
            </FormColumn>
          </FormRow>

          <FormSection title="Fornecedor" />
          <SelectField
            label="Fornecedor da Cultivar"
            value={idFornecedor}
            onChange={bind("idFornecedor", setIdFornecedor)}
            options={fornecedorOptions}
            loading={loadingRefs && fornecedorOptions.length === 0}
            allowClear
            clearLabel="Remover fornecedor"
            placeholder="Selecione (opcional)..."
            emptyMessage="Nenhum fornecedor cadastrado."
            actionLabel="Cadastrar fornecedor"
            onAction={() => navigation.navigate("AddFornecedorScreen", {})}
            hint="Opcional. Vincula a cultivar a quem fornece a semente."
          />

          <FormSection title="Praga Associada" />
          <SegmentedField
            label="Praga principal desta cultivar"
            value={pragaMode}
            onChange={(mode) => {
              setPragaMode(mode);
              clearError("idPraga");
            }}
            options={pragaModeOptions}
          />
          {pragaMode === "existing" && (
            <SelectField
              label="Praga cadastrada"
              required
              value={idPraga}
              onChange={bind("idPraga", setIdPraga)}
              options={pragaOptions}
              loading={loadingRefs && pragaOptions.length === 0}
              error={errors.idPraga}
              emptyMessage="Nenhuma praga cadastrada. Use a opção “Nova” para cadastrar."
            />
          )}
          {pragaMode === "new" && (
            <>
              <FormInput
                label="Nome Científico da Praga"
                required
                value={novaPragaCientifico}
                onChangeText={bind("novaPragaCientifico", setNovaPragaCientifico)}
                placeholder="Ex: Spodoptera frugiperda"
                maxLength={255}
                error={errors.novaPragaCientifico}
              />
              <FormInput
                label="Nome Comum da Praga"
                required
                value={novaPragaComum}
                onChangeText={bind("novaPragaComum", setNovaPragaComum)}
                placeholder="Ex: Lagarta-do-cartucho"
                maxLength={255}
              error={errors.novaPragaComum}
              />
              <FormInput
                label="Descrição"
                value={novaPragaDescricao}
                onChangeText={setNovaPragaDescricao}
                placeholder="Como a praga ataca a cultura (opcional)"
                multiline
                style={{ height: 80, textAlignVertical: "top", paddingTop: 12 }}
              />
            </>
          )}

          <FormSection title="Observações" />
          <FormInput
            label="Observações adicionais"
            value={observacao}
            onChangeText={setObservacao}
            multiline
            placeholder="Resistência a doenças, ciclo da variedade, etc."
            style={{ height: 100, textAlignVertical: "top", paddingTop: 12 }}
          />

          <TouchableOpacity
            style={[styles.createButton, isLoading && { opacity: 0.7 }]}
            onPress={handleCreateOrUpdate}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={styles.createButtonText}>
                {isEditMode ? "ATUALIZAR CULTIVAR" : "CADASTRAR CULTIVAR"}
              </Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.primary },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 15,
    paddingTop: Platform.OS === "ios" ? 50 : 40,
    paddingBottom: 15,
    backgroundColor: colors.primary,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.2)",
  },
  backButton: { padding: 5 },
  headerTitle: { color: colors.white, fontSize: 20, fontWeight: "bold" },
  formContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
    backgroundColor: "#1E322D",
  },
  subSectionTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: colors.white,
    marginTop: 20,
    marginBottom: 10,
    alignSelf: "center",
  },
  createButton: {
    backgroundColor: colors.secondary,
    borderRadius: 8,
    paddingVertical: 15,
    alignItems: "center",
    marginTop: 40,
    height: 54,
    justifyContent: "center",
  },
  createButtonText: { color: colors.white, fontSize: 18, fontWeight: "bold" },
  aduboRow: { flexDirection: "row", marginHorizontal: -5, alignItems: "flex-start" },
  aduboColumn: { flex: 1, marginHorizontal: 3 },
});
