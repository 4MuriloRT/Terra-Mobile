import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  Platform,
  KeyboardAvoidingView,
  ActivityIndicator,
  SafeAreaView,
  Modal,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute, useFocusEffect, RouteProp } from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  RootStackParamList,
  Plantio as PlantioType,
  Farm,
  Cultivar,
  Talhao,
  AnaliseSolo,
} from "../../screens/Types";
import { colors } from "../../components/Colors";
import {
  createPlantio,
  updatePlantio,
  deletePlantio as deletePlantioApi,
  createAnaliseSolo,
  getAnaliseSoloById,
  updateAnaliseSolo,
  deleteAnaliseSolo,
} from "../../services/api";
import { CustomPicker } from "../../components/CustomPicker";
import AnaliseSoloScreen from "./AnaliseSoloScreen";
import { fetchFarms, fetchCultivares, fetchTalhoesByFazenda, fetchAnalisesSolo } from "../../services/api";
import {
  FormSection,
  FormRow,
  FormColumn,
  FieldError,
  SelectField,
  ReadOnlyField,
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
import { formatCurrency } from "./plantioUtils";

// Tipagem para as props do componente
type NavigationProp = StackNavigationProp<
  RootStackParamList,
  "AddPlantioScreen"
>;
type AddPlantioRouteProp = RouteProp<RootStackParamList, "AddPlantioScreen">;

// Opções para os seletores
const fertilizerAndDefensiveUnitOptions = [
  { label: "KG/HA", value: "KG_HA" },
  { label: "G/HA", value: "G_HA" },
  { label: "ML/HA", value: "ML_HA" },
  { label: "L/HA", value: "L_HA" },
  { label: "TON/HA", value: "TON_HA" },
];

const plantioStatusOptions = [
  { label: "Planejado", value: "PLANEJADO" },
  { label: "Executado", value: "EXECUTADO" },
  { label: "Em Monitoramento", value: "EM_MONITORAMENTO" },
  { label: "Concluído", value: "CONCLUIDO" },
];

// (utilitários de data/número e FormRow/FormColumn agora vêm de utils/formUtils e components/FormFields)

export default function AddPlantioScreen() {
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<AddPlantioRouteProp>();
  const { farmId, cultureType, cultivarId, plantio } = route.params;
  const [isLoading, setIsLoading] = useState(false);
  const isEditing = !!plantio?.id;

  // --- Estados do Formulário ---
  const [dataPlantio, setDataPlantio] = useState("");
  const [dataEmergencia, setDataEmergencia] = useState("");
  const [dataPrevistaColheita, setDataPrevistaColheita] = useState("");
  const [dataMaturacao, setDataMaturacao] = useState("");
  const [areaPlantada, setAreaPlantada] = useState("");
  const [densidadePlanejada, setDensidadePlanejada] = useState("");
  const [densidadePlantioReal, setDensidadePlantioReal] = useState("");
  const [phSoloInicial, setPhSoloInicial] = useState("");
  const [umidadeSoloInicial, setUmidadeSoloInicial] = useState("");
  const [espacamentoEntreLinhas, setEspacamentoEntreLinhas] = useState("");
  const [loteSemente, setLoteSemente] = useState("");
  const [taxaGerminacao, setTaxaGerminacao] = useState("");
  const [tratamentoSemente, setTratamentoSemente] = useState("");
  const [profundidadeSemeadura, setProfundidadeSemeadura] = useState("");
  const [orientacaoTransplantio, setOrientacaoTransplantio] = useState("");
  const [mmAguaAplicado, setMmAguaAplicado] = useState("");
  const [irrigacaoVolume, setIrrigacaoVolume] = useState("");
  const [irrigacaoDuracao, setIrrigacaoDuracao] = useState("");
  const [aduboNitrogenioDose, setAduboNitrogenioDose] = useState("");
  const [aduboNitrogenioUnidade, setAduboNitrogenioUnidade] = useState("KG_HA");
  const [aduboPotassioDose, setAduboPotassioDose] = useState("");
  const [aduboPotassioUnidade, setAduboPotassioUnidade] = useState("KG_HA");
  const [aduboFosforoDose, setAduboFosforoDose] = useState("");
  const [aduboFosforoUnidade, setAduboFosforoUnidade] = useState("KG_HA");
  const [defensivoUtilizado, setDefensivoUtilizado] = useState("");
  const [doseDefensivo, setDoseDefensivo] = useState("");
  const [unidadeDefensivo, setUnidadeDefensivo] = useState("L_HA");
  const [custoSemente, setCustoSemente] = useState("");
  const [custoFertilizante, setCustoFertilizante] = useState("");
  const [custoDefensivo, setCustoDefensivo] = useState("");
  const [custoCombustivel, setCustoCombustivel] = useState("");
  const [custoOutros, setCustoOutros] = useState("");
  const [statusPlantio, setStatusPlantio] = useState("PLANEJADO");
  const [observacao, setObservacao] = useState("");

  const [isAnaliseModalVisible, setAnaliseModalVisible] = useState(false);
  const [dadosAnaliseSolo, setDadosAnaliseSolo] = useState<any>(null);
  const [analiseParaEditar, setAnaliseParaEditar] = useState<any>(null);

  // --- Vínculos obrigatórios: Fazenda, Cultivar, Talhão e Análise de Solo ---
  const [selectedFarmId, setSelectedFarmId] = useState<string>(farmId ?? "");
  const [selectedCultivarId, setSelectedCultivarId] = useState<string>(
    cultivarId ?? (plantio?.idCultivar ? String(plantio.idCultivar) : "")
  );
  const [selectedTalhaoId, setSelectedTalhaoId] = useState<string>(
    plantio?.idTalhao ? String(plantio.idTalhao) : ""
  );
  const [fazendas, setFazendas] = useState<Farm[]>([]);
  const [cultivares, setCultivares] = useState<Cultivar[]>([]);
  const [talhoes, setTalhoes] = useState<Talhao[]>([]);
  const [analises, setAnalises] = useState<AnaliseSolo[]>([]);
  const [loadingRefs, setLoadingRefs] = useState(true);
  const [loadingTalhoes, setLoadingTalhoes] = useState(false);
  const [talhaoPremiumBloqueado, setTalhaoPremiumBloqueado] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const talhaoRequestId = useRef(0);

  // Fazendas, cultivares (do tipo de cultura) e análises de solo — recarrega ao voltar
  // de "Cadastrar cultivar".
  const loadRefs = useCallback(async () => {
    setLoadingRefs(true);
    const [farmsRes, cultivaresRes, analisesRes] = await Promise.allSettled([
      fetchFarms(),
      fetchCultivares(cultureType ? { tipoPlanta: cultureType } : undefined),
      fetchAnalisesSolo(),
    ]);
    if (farmsRes.status === "fulfilled") setFazendas(farmsRes.value?.data ?? []);
    if (cultivaresRes.status === "fulfilled") setCultivares(cultivaresRes.value?.data ?? []);
    if (analisesRes.status === "fulfilled") {
      const value: any = analisesRes.value;
      setAnalises(value?.data ?? value ?? []);
    }
    setLoadingRefs(false);
  }, [cultureType]);

  // Talhões da fazenda selecionada (recurso Premium: 403 nos demais planos).
  const loadTalhoes = useCallback(async () => {
    const requestId = ++talhaoRequestId.current;
    if (!selectedFarmId) {
      setTalhoes([]);
      return;
    }
    setLoadingTalhoes(true);
    setTalhaoPremiumBloqueado(false);
    try {
      const res = await fetchTalhoesByFazenda(Number(selectedFarmId));
      if (requestId !== talhaoRequestId.current) return; // resposta obsoleta
      const ativos = (res.data ?? []).filter((t) => t.ativo !== false);
      setTalhoes(ativos);
      // Descarta um talhão que não pertença à fazenda atual.
      setSelectedTalhaoId((cur) =>
        cur && !ativos.some((t) => String(t.id) === cur) ? "" : cur
      );
    } catch (err: any) {
      if (requestId !== talhaoRequestId.current) return;
      setTalhoes([]);
      setSelectedTalhaoId("");
      if (err?.status === 403) setTalhaoPremiumBloqueado(true);
    } finally {
      if (requestId === talhaoRequestId.current) setLoadingTalhoes(false);
    }
  }, [selectedFarmId]);

  useFocusEffect(
    useCallback(() => {
      loadRefs();
    }, [loadRefs])
  );

  useFocusEffect(
    useCallback(() => {
      loadTalhoes();
    }, [loadTalhoes])
  );

  const fazendaOptions = useMemo(() => {
    const list = fazendas.map((f) => ({ label: f.nome, value: String(f.id) }));
    if (selectedFarmId && !list.some((o) => o.value === selectedFarmId)) {
      list.unshift({
        label: plantio?.fazenda?.nome ?? `Fazenda #${selectedFarmId}`,
        value: selectedFarmId,
      });
    }
    return list;
  }, [fazendas, selectedFarmId, plantio]);

  const cultivarOptions = useMemo(() => {
    const toOption = (c: { id: number | string; nomePopular: string; nomeCientifico?: string }) => ({
      label: c.nomeCientifico ? `${c.nomePopular} — ${c.nomeCientifico}` : c.nomePopular,
      value: String(c.id),
    });
    const list = cultivares.map(toOption);
    if (plantio?.cultivar && !list.some((o) => o.value === String(plantio.cultivar!.id))) {
      list.unshift(toOption(plantio.cultivar));
    }
    return list;
  }, [cultivares, plantio]);

  const talhaoOptions = useMemo(
    () =>
      talhoes.map((t) => ({
        label: `${t.nome} · ${numberToInput(t.areaHa)} ha`,
        value: String(t.id),
      })),
    [talhoes]
  );

  const analiseOptions = useMemo(() => {
    const list = analises.map((a) => ({
      label: `${a.nomeSolo?.trim() || "Análise"}${a.ph != null ? ` · pH ${numberToInput(a.ph)}` : ""} · #${a.id}`,
      value: String(a.id),
    }));
    const atual = dadosAnaliseSolo?.id;
    if (atual && !list.some((o) => o.value === String(atual))) {
      list.unshift({ label: `Análise #${atual}`, value: String(atual) });
    }
    return list;
  }, [analises, dadosAnaliseSolo]);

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

  const handleSelectFarm = (value: string) => {
    setSelectedFarmId(value);
    setSelectedTalhaoId(""); // o talhão pertence a UMA fazenda
    clearError("idFazenda");
    clearError("idTalhao");
  };

  const handleSelectTalhao = (value: string) => {
    setSelectedTalhaoId(value);
    clearError("idTalhao");
    const talhao = talhoes.find((t) => String(t.id) === value);
    // Sugere a área do talhão, sem sobrescrever o que o usuário já digitou.
    if (talhao && isBlank(areaPlantada)) {
      setAreaPlantada(numberToInput(talhao.areaHa));
      clearError("areaPlantada");
    }
  };

  const handleSelectAnalise = (value: string) => {
    clearError("idAnaliseSolo");
    if (!value) {
      setDadosAnaliseSolo(null);
      return;
    }
    setDadosAnaliseSolo(analises.find((a) => String(a.id) === value) ?? { id: Number(value) });
  };

  const upsertAnaliseNaLista = (analise: AnaliseSolo) =>
    setAnalises((prev) =>
      prev.some((a) => a.id === analise.id)
        ? prev.map((a) => (a.id === analise.id ? analise : a))
        : [analise, ...prev]
    );

  const removeAnaliseDaLista = (id: number) =>
    setAnalises((prev) => prev.filter((a) => a.id !== id));

  // --- Custos ---
  // custoSemente/Fertilizante/Defensivo são R$/ha; combustível e outros são R$ (ver DTO).
  // O back-end usa `custoTotal` do plantio no relatório de custo-safra, então calculamos aqui.
  const numOrUndefined = (text: string) => {
    const v = parseNumber(text);
    return v === undefined || Number.isNaN(v) ? undefined : v;
  };

  const hasCusto = [custoSemente, custoFertilizante, custoDefensivo, custoCombustivel, custoOutros].some(
    (t) => !isBlank(t)
  );

  const custoTotalCalculado = useMemo(() => {
    const area = numOrUndefined(areaPlantada) ?? 0;
    const porHa =
      (numOrUndefined(custoSemente) ?? 0) +
      (numOrUndefined(custoFertilizante) ?? 0) +
      (numOrUndefined(custoDefensivo) ?? 0);
    const fixos = (numOrUndefined(custoCombustivel) ?? 0) + (numOrUndefined(custoOutros) ?? 0);
    return Math.round((porHa * area + fixos) * 100) / 100;
  }, [areaPlantada, custoSemente, custoFertilizante, custoDefensivo, custoCombustivel, custoOutros]);

  // --- Validação ---
  const FIELD_LABELS: Record<string, string> = {
    idFazenda: "Fazenda",
    idCultivar: "Cultivar",
    idTalhao: "Talhão",
    idAnaliseSolo: "Análise de solo",
    dataPlantio: "Data de plantio",
    dataEmergencia: "Data de emergência",
    dataPrevistaColheita: "Previsão de colheita",
    dataMaturacao: "Data de maturação",
    areaPlantada: "Área plantada",
    densidadePlanejada: "Densidade planejada",
    densidadePlantioReal: "Densidade plantio real",
    phSoloInicial: "pH do solo inicial",
    umidadeSoloInicial: "Umidade do solo inicial",
    espacamentoEntreLinhas: "Espaçamento entre linhas",
    taxaGerminacao: "Taxa de germinação",
    profundidadeSemeadura: "Profundidade de semeadura",
    mmAguaAplicado: "mm de água aplicado",
    irrigacaoVolume: "Volume de irrigação",
    irrigacaoDuracao: "Duração da irrigação",
    aduboNitrogenioDose: "Dose de nitrogênio",
    aduboPotassioDose: "Dose de potássio",
    aduboFosforoDose: "Dose de fósforo",
    doseDefensivo: "Dose do defensivo",
    custoSemente: "Custo da semente",
    custoFertilizante: "Custo do fertilizante",
    custoDefensivo: "Custo do defensivo",
    custoCombustivel: "Custo do combustível",
    custoOutros: "Outros custos",
  };

  const validateForm = (): boolean => {
    if (loadingRefs || loadingTalhoes) {
      Alert.alert("Aguarde", "Ainda estamos carregando fazendas, talhões e cultivares.");
      return false;
    }

    const e: Record<string, string> = {};

    // Relacionamentos
    if (!selectedFarmId) e.idFazenda = "Selecione a fazenda.";
    if (!selectedCultivarId) e.idCultivar = "Selecione a cultivar.";
    // Na edição o back-end não devolve o talhão atual, então não podemos exigi-lo.
    if (!isEditing && talhoes.length > 0 && !selectedTalhaoId) e.idTalhao = "Selecione o talhão.";
    if (!isEditing && !dadosAnaliseSolo?.id) {
      e.idAnaliseSolo = "Selecione ou cadastre uma análise de solo.";
    }

    // Datas (reais; as opcionais não podem ser anteriores ao plantio)
    const plantioValido = isValidBrDate(dataPlantio);
    if (!plantioValido) e.dataPlantio = "Informe uma data válida (DD/MM/AAAA).";
    const optionalDate = (key: string, text: string) => {
      if (isBlank(text)) return;
      if (!isValidBrDate(text)) e[key] = "Data inválida (DD/MM/AAAA).";
      else if (plantioValido && compareBrDates(text, dataPlantio) < 0) {
        e[key] = "Não pode ser anterior à data de plantio.";
      }
    };
    optionalDate("dataEmergencia", dataEmergencia);
    optionalDate("dataPrevistaColheita", dataPrevistaColheita);
    optionalDate("dataMaturacao", dataMaturacao);

    // Números
    const check = (key: string, text: string, rule: NumberRule) => {
      const message = validateNumber(text, rule);
      if (message) e[key] = message;
    };
    check("areaPlantada", areaPlantada, { label: "a área plantada", required: true, min: 0, exclusiveMin: true });
    check("densidadePlanejada", densidadePlanejada, { label: "a densidade planejada", required: true, min: 0, exclusiveMin: true });
    check("densidadePlantioReal", densidadePlantioReal, { label: "a densidade real", min: 0, exclusiveMin: true });
    check("mmAguaAplicado", mmAguaAplicado, { label: "os mm de água aplicados (use 0 se não houve)", required: true, min: 0 });
    check("phSoloInicial", phSoloInicial, { label: "o pH", min: 0, max: 14 });
    check("umidadeSoloInicial", umidadeSoloInicial, { label: "a umidade", min: 0, max: 100 });
    check("taxaGerminacao", taxaGerminacao, { label: "a taxa", min: 0, max: 100 });
    check("espacamentoEntreLinhas", espacamentoEntreLinhas, { label: "o espaçamento", min: 0 });
    check("profundidadeSemeadura", profundidadeSemeadura, { label: "a profundidade", min: 0 });
    check("irrigacaoVolume", irrigacaoVolume, { label: "o volume", min: 0 });
    check("irrigacaoDuracao", irrigacaoDuracao, { label: "a duração", min: 0, integer: true });
    check("aduboNitrogenioDose", aduboNitrogenioDose, { label: "a dose", min: 0 });
    check("aduboPotassioDose", aduboPotassioDose, { label: "a dose", min: 0 });
    check("aduboFosforoDose", aduboFosforoDose, { label: "a dose", min: 0 });
    check("doseDefensivo", doseDefensivo, { label: "a dose", min: 0 });
    check("custoSemente", custoSemente, { label: "o custo", min: 0 });
    check("custoFertilizante", custoFertilizante, { label: "o custo", min: 0 });
    check("custoDefensivo", custoDefensivo, { label: "o custo", min: 0 });
    check("custoCombustivel", custoCombustivel, { label: "o custo", min: 0 });
    check("custoOutros", custoOutros, { label: "o custo", min: 0 });

    setErrors(e);
    const entries = Object.entries(e);
    if (entries.length > 0) {
      const lista = entries
        .slice(0, 5)
        .map(([key, message]) => `• ${FIELD_LABELS[key] ?? key}: ${message}`)
        .join("\n");
      const resto = entries.length > 5 ? `\n… e mais ${entries.length - 5}.` : "";
      Alert.alert("Revise o formulário", `${lista}${resto}`);
      return false;
    }
    return true;
  };

  useEffect(() => {
    if (isEditing && plantio) {
      setDataPlantio(isoToBrDate(plantio.dataPlantio));
      setDataEmergencia(isoToBrDate(plantio.dataEmergencia));
      setDataPrevistaColheita(isoToBrDate(plantio.dataPrevistaColheita));
      setDataMaturacao(isoToBrDate(plantio.dataMaturacao));
      setAreaPlantada(numberToInput(plantio.areaPlantada));
      setDensidadePlanejada(numberToInput(plantio.densidadePlanejada));
      setDensidadePlantioReal(numberToInput(plantio.densidadePlantioReal));
      setPhSoloInicial(numberToInput(plantio.phSoloInicial));
      setUmidadeSoloInicial(numberToInput(plantio.umidadeSoloInicial));
      setEspacamentoEntreLinhas(numberToInput(plantio.espacamentoEntreLinhas));
      setLoteSemente(plantio.loteSemente || "");
      setTaxaGerminacao(numberToInput(plantio.taxaGerminacao));
      setTratamentoSemente(plantio.tratamentoSemente || "");
      setProfundidadeSemeadura(numberToInput(plantio.profundidadeSemeadura));
      setOrientacaoTransplantio(plantio.orientacaoTransplantio || "");
      setMmAguaAplicado(numberToInput(plantio.mmAguaAplicado));
      setIrrigacaoVolume(numberToInput(plantio.irrigacaoVolume));
      setIrrigacaoDuracao(numberToInput(plantio.irrigacaoDuracao));
      setAduboNitrogenioDose(numberToInput(plantio.aduboNitrogenioDose));
      setAduboNitrogenioUnidade(plantio.aduboNitrogenioUnidade || "KG_HA");
      setAduboPotassioDose(numberToInput(plantio.aduboPotassioDose));
      setAduboPotassioUnidade(plantio.aduboPotassioUnidade || "KG_HA");
      setAduboFosforoDose(numberToInput(plantio.aduboFosforoDose));
      setAduboFosforoUnidade(plantio.aduboFosforoUnidade || "KG_HA");
      setDefensivoUtilizado(plantio.defensivoUtilizado || "");
      setDoseDefensivo(numberToInput(plantio.doseDefensivo));
      setUnidadeDefensivo(plantio.unidadeDefensivo || "L_HA");
      setCustoSemente(numberToInput(plantio.custoSemente));
      setCustoFertilizante(numberToInput(plantio.custoFertilizante));
      setCustoDefensivo(numberToInput(plantio.custoDefensivo));
      setCustoCombustivel(numberToInput(plantio.custoCombustivel));
      setCustoOutros(numberToInput(plantio.custoOutros));
      setStatusPlantio(plantio.statusPlantio || "PLANEJADO");
      setObservacao(plantio.observacao || "");
      if (plantio.idAnaliseSolo) {
        setDadosAnaliseSolo({ id: plantio.idAnaliseSolo });
      }
    }
  }, [plantio, isEditing]);

  const handleOpenAnaliseModal = async () => {
    let dataParaModal = null;
    if (dadosAnaliseSolo?.id) {
      setIsLoading(true);
      try {
        const token = await AsyncStorage.getItem("@TerraManager:token");
        if (!token) throw new Error("Token não encontrado.");
        const response = await getAnaliseSoloById(dadosAnaliseSolo.id);
        dataParaModal = response.data || response;
      } catch (error) {
        Alert.alert(
          "Erro",
          "Não foi possível carregar os dados da análise existente."
        );
        setIsLoading(false);
        return;
      }
      setIsLoading(false);
    }
    setAnaliseParaEditar(dataParaModal);
    setAnaliseModalVisible(true);
  };

  const handleSaveAnaliseData = async (data: any) => {
    setIsLoading(true);
    try {
      const token = await AsyncStorage.getItem("@TerraManager:token");
      if (!token) throw new Error("Token não encontrado.");

      let analiseSalva;
      if (data.id) {
        const response = await updateAnaliseSolo(data.id, data);
        analiseSalva = response.data || response;
      } else {
        const response = await createAnaliseSolo(data);
        analiseSalva = response.data || response;
      }

      setDadosAnaliseSolo(analiseSalva);
      upsertAnaliseNaLista(analiseSalva);
      clearError("idAnaliseSolo");
      setAnaliseModalVisible(false);
      Alert.alert(
        "Sucesso",
        `Análise de solo ${data.id ? "atualizada" : "criada"}.`
      );
    } catch (error: any) {
      const errorMessages = (error as any).response?.data?.message;
      let detailedError = "Não foi possível salvar a análise de solo.";

      if (Array.isArray(errorMessages)) {
        detailedError = errorMessages.join("\n");
      } else if (typeof errorMessages === "string") {
        detailedError = errorMessages;
      }

      console.error(
        "ERRO DETALHADO DA API:",
        JSON.stringify((error as any).response?.data, null, 2)
      );
      Alert.alert("Erro de Validação", detailedError);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteAnalise = async (id: number) => {
    setIsLoading(true);
    try {
      const token = await AsyncStorage.getItem("@TerraManager:token");
      if (!token) throw new Error("Token não encontrado.");

      await deleteAnaliseSolo(id);
      setDadosAnaliseSolo(null);
      removeAnaliseDaLista(id);
      setAnaliseParaEditar(null);
      setAnaliseModalVisible(false);
      Alert.alert("Sucesso", "Análise de solo desvinculada e deletada.");
    } catch (error) {
      Alert.alert("Erro", "Não foi possível deletar a análise.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSavePlantio = async () => {
    if (!validateForm()) return;
    setIsLoading(true);
    try {
      const token = await AsyncStorage.getItem("@TerraManager:token");
      if (!token) throw new Error("Sessão expirada.");

      const num = numOrUndefined;
      const densidadePlan = num(densidadePlanejada);
      const nDose = num(aduboNitrogenioDose);
      const pDose = num(aduboPotassioDose);
      const fDose = num(aduboFosforoDose);
      const defDose = num(doseDefensivo);

      const payload = {
        idFazenda: Number(selectedFarmId),
        idCultivar: Number(selectedCultivarId),
        idTalhao: selectedTalhaoId ? Number(selectedTalhaoId) : undefined,
        idAnaliseSolo: dadosAnaliseSolo?.id ? Number(dadosAnaliseSolo.id) : undefined,
        dataPlantio: brDateToISO(dataPlantio) ?? undefined,
        dataEmergencia: brDateToISO(dataEmergencia) ?? undefined,
        dataPrevistaColheita: brDateToISO(dataPrevistaColheita) ?? undefined,
        dataMaturacao: brDateToISO(dataMaturacao) ?? undefined,
        areaPlantada: num(areaPlantada),
        densidadePlanejada: densidadePlan,
        // O DTO exige este campo; sem valor informado, assume a densidade planejada.
        densidadePlantioReal: num(densidadePlantioReal) ?? densidadePlan,
        phSoloInicial: num(phSoloInicial),
        umidadeSoloInicial: num(umidadeSoloInicial),
        espacamentoEntreLinhas: num(espacamentoEntreLinhas),
        loteSemente: loteSemente.trim() || undefined,
        taxaGerminacao: num(taxaGerminacao),
        tratamentoSemente: tratamentoSemente.trim() || undefined,
        profundidadeSemeadura: num(profundidadeSemeadura),
        orientacaoTransplantio: orientacaoTransplantio.trim() || undefined,
        mmAguaAplicado: num(mmAguaAplicado),
        irrigacaoVolume: num(irrigacaoVolume),
        irrigacaoDuracao: toInt(num(irrigacaoDuracao)), // Int no Prisma (minutos)
        aduboNitrogenioDose: nDose,
        aduboNitrogenioUnidade: nDose !== undefined ? aduboNitrogenioUnidade : undefined,
        aduboPotassioDose: pDose,
        aduboPotassioUnidade: pDose !== undefined ? aduboPotassioUnidade : undefined,
        aduboFosforoDose: fDose,
        aduboFosforoUnidade: fDose !== undefined ? aduboFosforoUnidade : undefined,
        defensivoUtilizado: defensivoUtilizado.trim() || undefined,
        doseDefensivo: defDose,
        unidadeDefensivo: defDose !== undefined ? unidadeDefensivo : undefined,
        custoSemente: num(custoSemente),
        custoFertilizante: num(custoFertilizante),
        custoDefensivo: num(custoDefensivo),
        custoCombustivel: num(custoCombustivel),
        custoOutros: num(custoOutros),
        custoTotal: hasCusto ? custoTotalCalculado : undefined,
        statusPlantio,
        observacao: observacao.trim() || undefined,
      };

      // PUT genérico: campos omitidos não são alterados, então limpamos os vazios com `null`.
      // Exceção: o talhão atual não é devolvido pela API — só enviamos se o usuário escolher um.
      const updatePayload = Object.fromEntries(
        Object.entries(payload)
          .filter(([key, value]) => !(key === "idTalhao" && value === undefined))
          .map(([key, value]) => [key, value === undefined ? null : value])
      );

      if (isEditing) {
        await updatePlantio(plantio.id, updatePayload);
        Alert.alert("Sucesso!", "Plantio atualizado!");
      } else {
        await createPlantio(payload);
        Alert.alert("Sucesso!", "Novo plantio cadastrado!");
      }
      navigation.navigate("ListPlantioScreen", { farmId: selectedFarmId, cultureType });
    } catch (error: any) {
      const errorMessage =
        error.response?.data?.message?.[0] ||
        error.message ||
        "Não foi possível conectar ao servidor.";
      Alert.alert("Erro ao Salvar", errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeletePlantio = () => {
    if (!plantio?.id) return;
    Alert.alert(
      "Confirmar Exclusão",
      "Você tem certeza que deseja deletar este plantio?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Deletar",
          style: "destructive",
          onPress: async () => {
            setIsLoading(true);
            try {
              const token = await AsyncStorage.getItem("@TerraManager:token");
              if (!token) throw new Error("Sessão expirada.");
              await deletePlantioApi(plantio.id);
              Alert.alert("Sucesso!", "Plantio deletado.");
              navigation.navigate("ListPlantioScreen", { farmId, cultureType });
            } catch (error: any) {
              const errorMessage =
                error.response?.data?.message?.[0] ||
                error.message ||
                "Não foi possível deletar.";
              Alert.alert("Erro ao Deletar", errorMessage);
            } finally {
              setIsLoading(false);
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
          >
            <Ionicons name="arrow-back" size={24} color={colors.white} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>
            {isEditing ? "Editar Plantio" : "Adicionar Plantio"}
          </Text>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView
          contentContainerStyle={styles.formContent}
          showsVerticalScrollIndicator={false}
        >
          <FormSection
            title="Vínculos do Plantio"
            hint="Fazenda, talhão, cultivar e análise de solo associados a este plantio."
          />
          <SelectField
            label="Fazenda"
            required
            value={selectedFarmId}
            onChange={handleSelectFarm}
            options={fazendaOptions}
            loading={loadingRefs && fazendaOptions.length === 0}
            disabled={isEditing}
            error={errors.idFazenda}
            placeholder="Selecione a fazenda..."
            emptyMessage="Nenhuma fazenda cadastrada."
            hint={isEditing ? "A fazenda não pode ser alterada após o cadastro." : undefined}
          />
          <SelectField
            label="Talhão"
            required={!isEditing && talhoes.length > 0}
            value={selectedTalhaoId}
            onChange={handleSelectTalhao}
            options={talhaoOptions}
            loading={loadingTalhoes}
            disabled={!selectedFarmId}
            allowClear={isEditing}
            clearLabel="Manter o talhão atual"
            error={errors.idTalhao}
            placeholder="Selecione o talhão..."
            emptyMessage={
              talhaoPremiumBloqueado
                ? "Talhões estão disponíveis apenas no plano Premium. O plantio será vinculado somente à fazenda."
                : "Esta fazenda ainda não possui talhões."
            }
            actionLabel={talhaoPremiumBloqueado ? undefined : "Cadastrar talhão"}
            onAction={
              talhaoPremiumBloqueado || !selectedFarmId
                ? undefined
                : () => navigation.navigate("AddTalhaoScreen", { fazendaId: Number(selectedFarmId) })
            }
            hint={
              isEditing
                ? "O talhão atual não é retornado pela API; selecione apenas para alterá-lo."
                : undefined
            }
          />
          <SelectField
            label="Cultivar"
            required
            value={selectedCultivarId}
            onChange={bind("idCultivar", setSelectedCultivarId)}
            options={cultivarOptions}
            loading={loadingRefs && cultivarOptions.length === 0}
            error={errors.idCultivar}
            placeholder="Selecione a cultivar..."
            emptyMessage={`Nenhuma cultivar${cultureType ? ` de ${cultureType}` : ""} cadastrada.`}
            actionLabel="Cadastrar cultivar"
            onAction={() => navigation.navigate("AddCultivoScreen", {})}
          />

          <Text style={styles.sectionTitle}>Análise de Solo{isEditing ? "" : " *"}</Text>
          <SelectField
            label="Análise de solo vinculada"
            value={dadosAnaliseSolo?.id ? String(dadosAnaliseSolo.id) : ""}
            onChange={handleSelectAnalise}
            options={analiseOptions}
            loading={loadingRefs && analiseOptions.length === 0}
            error={errors.idAnaliseSolo}
            placeholder="Selecione a análise..."
            emptyMessage="Nenhuma análise cadastrada. Use o botão abaixo para criar a primeira."
          />
          <TouchableOpacity
            style={styles.analiseButton}
            onPress={handleOpenAnaliseModal}
            disabled={isLoading}
          >
            {isLoading && !isAnaliseModalVisible ? (
              <ActivityIndicator size="small" color={colors.white} />
            ) : (
              <>
                <Ionicons name="flask-outline" size={22} color={colors.white} />
                <Text style={styles.analiseButtonText}>
                  {dadosAnaliseSolo
                    ? "Visualizar / Editar Análise"
                    : "Adicionar Análise de Solo"}
                </Text>
              </>
            )}
          </TouchableOpacity>
          {dadosAnaliseSolo?.id && (
            <Text style={styles.analiseStatusText}>
              {`Análise ID ${dadosAnaliseSolo.id} associada.`}
            </Text>
          )}

          <Text style={styles.sectionTitle}>Dados Base do Plantio</Text>
          <FormRow>
            <FormColumn>
              <Text style={styles.inputLabel}>Data de Plantio *</Text>
              <TextInput
                style={[styles.input, errors.dataPlantio && styles.inputError]}
                value={dataPlantio}
                onChangeText={(t) => bind("dataPlantio", setDataPlantio)(maskDate(t))}
                placeholder="DD/MM/AAAA"
                keyboardType="numeric"
                maxLength={10}
              />
              <FieldError message={errors.dataPlantio} />
            </FormColumn>
            <FormColumn>
              <Text style={styles.inputLabel}>Data de Emergência</Text>
              <TextInput
                style={[styles.input, errors.dataEmergencia && styles.inputError]}
                value={dataEmergencia}
                onChangeText={(t) => bind("dataEmergencia", setDataEmergencia)(maskDate(t))}
                placeholder="DD/MM/AAAA"
                keyboardType="numeric"
                maxLength={10}
              />
              <FieldError message={errors.dataEmergencia} />
            </FormColumn>
          </FormRow>
          <FormRow>
            <FormColumn>
              <Text style={styles.inputLabel}>Previsão de Colheita</Text>
              <TextInput
                style={[styles.input, errors.dataPrevistaColheita && styles.inputError]}
                value={dataPrevistaColheita}
                onChangeText={(t) => bind("dataPrevistaColheita", setDataPrevistaColheita)(maskDate(t))}
                placeholder="DD/MM/AAAA"
                keyboardType="numeric"
                maxLength={10}
              />
              <FieldError message={errors.dataPrevistaColheita} />
            </FormColumn>
            <FormColumn>
              <Text style={styles.inputLabel}>Data de Maturação</Text>
              <TextInput
                style={[styles.input, errors.dataMaturacao && styles.inputError]}
                value={dataMaturacao}
                onChangeText={(t) => bind("dataMaturacao", setDataMaturacao)(maskDate(t))}
                placeholder="DD/MM/AAAA"
                keyboardType="numeric"
                maxLength={10}
              />
              <FieldError message={errors.dataMaturacao} />
            </FormColumn>
          </FormRow>
          <FormRow>
            <FormColumn>
              <Text style={styles.inputLabel}>Área Plantada (ha) *</Text>
              <TextInput
                style={[styles.input, errors.areaPlantada && styles.inputError]}
                value={areaPlantada}
                onChangeText={bind("areaPlantada", setAreaPlantada)}
                keyboardType="numeric"
              />
              <FieldError message={errors.areaPlantada} />
            </FormColumn>
            <FormColumn>
              <Text style={styles.inputLabel}>Densidade Planejada *</Text>
              <TextInput
                style={[styles.input, errors.densidadePlanejada && styles.inputError]}
                value={densidadePlanejada}
                onChangeText={bind("densidadePlanejada", setDensidadePlanejada)}
                keyboardType="numeric"
              />
              <FieldError message={errors.densidadePlanejada} />
            </FormColumn>
          </FormRow>
          <FormRow>
            <FormColumn>
              <Text style={styles.inputLabel}>Densidade Plantio Real</Text>
              <TextInput
                style={[styles.input, errors.densidadePlantioReal && styles.inputError]}
                value={densidadePlantioReal}
                onChangeText={bind("densidadePlantioReal", setDensidadePlantioReal)}
                keyboardType="numeric"
              />
              <FieldError message={errors.densidadePlantioReal} />
            </FormColumn>
            <FormColumn>
              <Text style={styles.inputLabel}>pH Solo Inicial</Text>
              <TextInput
                style={[styles.input, errors.phSoloInicial && styles.inputError]}
                value={phSoloInicial}
                onChangeText={bind("phSoloInicial", setPhSoloInicial)}
                keyboardType="numeric"
              />
              <FieldError message={errors.phSoloInicial} />
            </FormColumn>
          </FormRow>
          <FormRow>
            <FormColumn>
              <Text style={styles.inputLabel}>Umidade Solo Inicial</Text>
              <TextInput
                style={[styles.input, errors.umidadeSoloInicial && styles.inputError]}
                value={umidadeSoloInicial}
                onChangeText={bind("umidadeSoloInicial", setUmidadeSoloInicial)}
                keyboardType="numeric"
              />
              <FieldError message={errors.umidadeSoloInicial} />
            </FormColumn>
            <FormColumn>
              <Text style={styles.inputLabel}>Espaçamento (linhas)</Text>
              <TextInput
                style={styles.input}
                value={espacamentoEntreLinhas}
                onChangeText={setEspacamentoEntreLinhas}
                keyboardType="numeric"
              />
            </FormColumn>
          </FormRow>
          <FormRow>
            <FormColumn>
              <Text style={styles.inputLabel}>Lote de Semente</Text>
              <TextInput
                style={styles.input}
                value={loteSemente}
                onChangeText={setLoteSemente}
              />
            </FormColumn>
            <FormColumn>
              <Text style={styles.inputLabel}>Taxa de Germinação (%)</Text>
              <TextInput
                style={[styles.input, errors.taxaGerminacao && styles.inputError]}
                value={taxaGerminacao}
                onChangeText={bind("taxaGerminacao", setTaxaGerminacao)}
                keyboardType="numeric"
              />
              <FieldError message={errors.taxaGerminacao} />
            </FormColumn>
          </FormRow>
          <FormRow>
            <FormColumn>
              <Text style={styles.inputLabel}>Tratamento de Semente</Text>
              <TextInput
                style={styles.input}
                value={tratamentoSemente}
                onChangeText={setTratamentoSemente}
              />
            </FormColumn>
            <FormColumn>
              <Text style={styles.inputLabel}>Profundidade Semeadura</Text>
              <TextInput
                style={styles.input}
                value={profundidadeSemeadura}
                onChangeText={setProfundidadeSemeadura}
                keyboardType="numeric"
              />
            </FormColumn>
          </FormRow>
          <FormRow>
            <FormColumn>
              <Text style={styles.inputLabel}>Orientação Transplantio</Text>
              <TextInput
                style={styles.input}
                value={orientacaoTransplantio}
                onChangeText={setOrientacaoTransplantio}
              />
            </FormColumn>
          </FormRow>

          <Text style={styles.sectionTitle}>Irrigação</Text>
          <FormRow>
            <FormColumn>
              <Text style={styles.inputLabel}>mm de Água Aplicado *</Text>
              <TextInput
                style={[styles.input, errors.mmAguaAplicado && styles.inputError]}
                value={mmAguaAplicado}
                onChangeText={bind("mmAguaAplicado", setMmAguaAplicado)}
                keyboardType="numeric"
              />
              <FieldError message={errors.mmAguaAplicado} />
            </FormColumn>
            <FormColumn>
              <Text style={styles.inputLabel}>Volume de Irrigação</Text>
              <TextInput
                style={styles.input}
                value={irrigacaoVolume}
                onChangeText={setIrrigacaoVolume}
                keyboardType="numeric"
              />
            </FormColumn>
            <FormColumn>
              <Text style={styles.inputLabel}>Duração da Irrigação</Text>
              <TextInput
                style={styles.input}
                value={irrigacaoDuracao}
                onChangeText={setIrrigacaoDuracao}
                keyboardType="numeric"
              />
            </FormColumn>
          </FormRow>

          <Text style={styles.sectionTitle}>Adubação e Defensivos</Text>
          <Text style={styles.inputLabel}>Dose de Nitrogênio (N)</Text>
          <FormRow>
            <FormColumn flex={2}>
              <TextInput
                style={styles.input}
                value={aduboNitrogenioDose}
                onChangeText={setAduboNitrogenioDose}
                keyboardType="numeric"
                placeholder="Valor"
              />
            </FormColumn>
            <FormColumn flex={1.5}>
              <CustomPicker
                selectedValue={aduboNitrogenioUnidade}
                onValueChange={setAduboNitrogenioUnidade}
                options={fertilizerAndDefensiveUnitOptions}
              />
            </FormColumn>
          </FormRow>
          <Text style={styles.inputLabel}>Dose de Potássio (K)</Text>
          <FormRow>
            <FormColumn flex={2}>
              <TextInput
                style={styles.input}
                value={aduboPotassioDose}
                onChangeText={setAduboPotassioDose}
                keyboardType="numeric"
                placeholder="Valor"
              />
            </FormColumn>
            <FormColumn flex={1.5}>
              <CustomPicker
                selectedValue={aduboPotassioUnidade}
                onValueChange={setAduboPotassioUnidade}
                options={fertilizerAndDefensiveUnitOptions}
              />
            </FormColumn>
          </FormRow>
          <Text style={styles.inputLabel}>Dose de Fósforo (P)</Text>
          <FormRow>
            <FormColumn flex={2}>
              <TextInput
                style={styles.input}
                value={aduboFosforoDose}
                onChangeText={setAduboFosforoDose}
                keyboardType="numeric"
                placeholder="Valor"
              />
            </FormColumn>
            <FormColumn flex={1.5}>
              <CustomPicker
                selectedValue={aduboFosforoUnidade}
                onValueChange={setAduboFosforoUnidade}
                options={fertilizerAndDefensiveUnitOptions}
              />
            </FormColumn>
          </FormRow>
          <Text style={styles.inputLabel}>Defensivo Utilizado</Text>
          <TextInput
            style={styles.input}
            value={defensivoUtilizado}
            onChangeText={setDefensivoUtilizado}
            placeholder="Nome do produto"
          />
          <Text style={styles.inputLabel}>Dose do Defensivo</Text>
          <FormRow>
            <FormColumn flex={2}>
              <TextInput
                style={styles.input}
                value={doseDefensivo}
                onChangeText={setDoseDefensivo}
                keyboardType="numeric"
                placeholder="Valor"
              />
            </FormColumn>
            <FormColumn flex={1.5}>
              <CustomPicker
                selectedValue={unidadeDefensivo}
                onValueChange={setUnidadeDefensivo}
                options={fertilizerAndDefensiveUnitOptions}
              />
            </FormColumn>
          </FormRow>

          <Text style={styles.sectionTitle}>Custos</Text>
          <FormRow>
            <FormColumn>
              <Text style={styles.inputLabel}>Custo da Semente (R$/ha)</Text>
              <TextInput
                style={styles.input}
                value={custoSemente}
                onChangeText={setCustoSemente}
                keyboardType="numeric"
              />
            </FormColumn>
            <FormColumn>
              <Text style={styles.inputLabel}>Custo do Fertilizante (R$/ha)</Text>
              <TextInput
                style={styles.input}
                value={custoFertilizante}
                onChangeText={setCustoFertilizante}
                keyboardType="numeric"
              />
            </FormColumn>
          </FormRow>
          <FormRow>
            <FormColumn>
              <Text style={styles.inputLabel}>Custo do Defensivo (R$/ha)</Text>
              <TextInput
                style={styles.input}
                value={custoDefensivo}
                onChangeText={setCustoDefensivo}
                keyboardType="numeric"
              />
            </FormColumn>
            <FormColumn>
              <Text style={styles.inputLabel}>Custo do Combustível (R$)</Text>
              <TextInput
                style={styles.input}
                value={custoCombustivel}
                onChangeText={setCustoCombustivel}
                keyboardType="numeric"
              />
            </FormColumn>
          </FormRow>
          <FormRow>
            <FormColumn>
              <Text style={styles.inputLabel}>Outros Custos (R$)</Text>
              <TextInput
                style={styles.input}
                value={custoOutros}
                onChangeText={setCustoOutros}
                keyboardType="numeric"
              />
            </FormColumn>
          </FormRow>
          <ReadOnlyField
            label="Custo total estimado"
            value={hasCusto ? formatCurrency(custoTotalCalculado) : "—"}
            hint="(semente + fertilizante + defensivo) × área plantada + combustível + outros. Enviado ao salvar."
          />

          <Text style={styles.sectionTitle}>Observações</Text>
          <Text style={styles.inputLabel}>Status do Plantio</Text>
          <CustomPicker
            selectedValue={statusPlantio}
            onValueChange={setStatusPlantio}
            options={plantioStatusOptions}
          />
          <Text style={styles.inputLabel}>Observações Adicionais</Text>
          <TextInput
            style={[styles.input, { height: 100, textAlignVertical: "top" }]}
            value={observacao}
            onChangeText={setObservacao}
            multiline
            placeholder="Digite aqui..."
          />
        </ScrollView>

        <View style={styles.buttonContainer}>
          {isEditing && (
            <TouchableOpacity
              style={styles.deleteButton}
              onPress={handleDeletePlantio}
              disabled={isLoading}
            >
              <Text style={styles.buttonText}>DELETAR PLANTIO</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.saveButton}
            onPress={handleSavePlantio}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={styles.buttonText}>
                {isEditing ? "SALVAR ALTERAÇÕES" : "CRIAR PLANTIO"}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      <Modal visible={isAnaliseModalVisible} animationType="slide">
        <AnaliseSoloScreen
          farmId={selectedFarmId}
          initialData={analiseParaEditar}
          onClose={() => setAnaliseModalVisible(false)}
          onSave={handleSaveAnaliseData}
          onDelete={handleDeleteAnalise}
        />
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#1E322D" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 15,
    paddingTop: Platform.OS === "ios" ? 10 : 15,
    paddingBottom: 15,
    backgroundColor: colors.primary,
  },
  backButton: { padding: 5 },
  headerTitle: { color: colors.white, fontSize: 20, fontWeight: "bold" },
  formContent: { paddingHorizontal: 20, paddingBottom: 20 },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: colors.white,
    marginTop: 25,
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.secondary,
    paddingBottom: 5,
  },
  inputLabel: {
    fontSize: 14,
    color: "rgba(255,255,255,0.8)",
    marginBottom: 8,
    marginTop: 10,
  },
  input: {
    backgroundColor: colors.white,
    borderRadius: 8,
    paddingHorizontal: 15,
    height: 50,
    fontSize: 16,
    color: colors.textPrimary,
  },
  inputError: { borderWidth: 2, borderColor: colors.danger },
  buttonContainer: {
    padding: 20,
    backgroundColor: "#1E322D",
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.1)",
  },
  saveButton: {
    backgroundColor: colors.secondary,
    borderRadius: 8,
    paddingVertical: 15,
    alignItems: "center",
    justifyContent: "center",
    height: 54,
  },
  deleteButton: {
    backgroundColor: colors.danger,
    borderRadius: 8,
    paddingVertical: 15,
    alignItems: "center",
    justifyContent: "center",
    height: 54,
    marginBottom: 10,
  },
  buttonText: { color: colors.white, fontSize: 16, fontWeight: "bold" },
  analiseButton: {
    backgroundColor: "#007BFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 15,
    borderRadius: 8,
    marginTop: 10,
  },
  analiseButtonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: "bold",
    marginLeft: 10,
  },
  analiseStatusText: {
    color: "rgba(255,255,255,0.7)",
    textAlign: "center",
    marginTop: 8,
    fontStyle: "italic",
  },
});
