// src/services/api.ts
// Serviço centralizado de API usando axios com interceptors de autenticação automática

import axios from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { API_BASE_URL } from "../config/api.config";
import {
  Farm,
  Cultivar,
  Talhao,
  CreateTalhaoInput,
  TalhaoResumo,
  TalhaoMapaFeatureCollection,
  OperacaoPlantio,
  Aplicacao,
  ProdutoEstoque,
  Fornecedor,
  StatusPlantio,
  Plantio,
  PlantioListResponse,
  PlantioFiltro,
  CreatePlantioPayload,
  CreateOperacaoPlantioPayload,
  CreateAplicacaoPayload,
  CustoSafra,
  TipoPlanta,
  Praga,
  CreatePragaPayload,
  CreateCultivarPayload,
  CultivarFiltro,
  AnaliseSolo,
} from "../screens/Types";

// ─── INSTÂNCIA AXIOS ─────────────────────────────────────────────────────────

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: { "Content-Type": "application/json" },
});

// Interceptor: injeta o token automaticamente em cada requisição
api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem("@TerraManager:token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Mensagens genéricas que o filtro global do back-end usa; o motivo real vem em `details`
const GENERIC_BACKEND_MESSAGES = [
  "Invalid request parameters.",
  "The requested resource was not found.",
  "A server error occurred. Please contact support.",
];

// Interceptor: extrai a mensagem de erro do backend de forma padronizada
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const data = error?.response?.data;
    const status: number | undefined = error?.response?.status;
    let message: any = data?.message || error?.message || "Erro de conexão com o servidor.";

    const details = data?.details;
    if (Array.isArray(details) && details.length > 0) {
      message = details.join(", ");
    } else if (
      typeof details === "string" &&
      details &&
      details !== "No additional details" &&
      (typeof message !== "string" || GENERIC_BACKEND_MESSAGES.includes(message))
    ) {
      message = details;
    } else if (Array.isArray(message)) {
      message = message.join(", ");
    }

    if (!error?.response) {
      message = "Não foi possível conectar ao servidor. Verifique sua conexão.";
    }

    const err = new Error(typeof message === "string" ? message : "Erro inesperado.") as Error & {
      status?: number;
      response?: any;
    };
    err.status = status;
    err.response = error?.response;
    return Promise.reject(err);
  }
);

// ─── AUTH ─────────────────────────────────────────────────────────────────────

export const authLogin = async (email: string, password: string) => {
  const { data } = await api.post("/auth/login", { email, password });
  return data; // { id, name, email, role, accessToken }
};

export const authRegister = async (registerData: {
  nome: string;
  email: string;
  password: string;
  cpf?: string;
  telefone?: string;
  role?: string;
  idPlano?: number;
}) => {
  const { data } = await api.post("/auth/register", registerData);
  return data;
};

export const authForgotPassword = async (email: string) => {
  const { data } = await api.post("/auth/forgot-password", { email });
  return data;
};

export const authVerifyResetToken = async (token: string) => {
  const { data } = await api.post("/auth/verify-reset-password-token", { token });
  return data;
};

export const authResetPassword = async (
  token: string,
  newPassword: string,
  confirmPassword: string
) => {
  const { data } = await api.post("/auth/reset-password", {
    token,
    newPassword,
    confirmPassword,
  });
  return data;
};

// ─── FAZENDA ─────────────────────────────────────────────────────────────────

/** Dados do formulário de fazenda (antes da normalização). */
export type FarmInput = {
  nome: string;
  latitude: number;
  longitude: number;
  municipio: string;
  uf: string;
  cnpj?: string | null;
  areaTotal?: number | null;
  soloPredominante?: string | null;
  cultivoPredominante?: string | null;
};

/**
 * Monta o corpo aceito pelo CreateFazendaDto do back-end.
 * - Envia somente campos do DTO (o ValidationPipe rejeita campos extras).
 * - CNPJ só com dígitos e omitido quando vazio ("" causa conflito de unique).
 * - Campos opcionais vazios são omitidos.
 */
export const buildFarmPayload = (input: FarmInput) => {
  const payload: Record<string, string | number> = {
    nome: input.nome.trim(),
    latitude: Number(input.latitude),
    longitude: Number(input.longitude),
    municipio: input.municipio.trim(),
    uf: input.uf.trim().toUpperCase(),
  };
  const cnpj = (input.cnpj || "").replace(/\D/g, "");
  if (cnpj) payload.cnpj = cnpj;
  if (input.areaTotal !== null && input.areaTotal !== undefined && !isNaN(Number(input.areaTotal))) {
    payload.areaTotal = Number(input.areaTotal);
  }
  const solo = (input.soloPredominante || "").trim();
  if (solo) payload.soloPredominante = solo;
  const cultivo = (input.cultivoPredominante || "").trim();
  if (cultivo) payload.cultivoPredominante = cultivo;
  return payload;
};

/** Lista todas as fazendas do usuário logado (o back-end pagina em 10 por padrão). */
export const fetchFarms = async (): Promise<{ data: Farm[]; count: number }> => {
  const { data } = await api.get("/fazenda/lista", { params: { page: 1, pageSize: 100 } });
  return data;
};

export const fetchFarmById = async (id: string | number): Promise<Farm> => {
  const { data } = await api.get(`/fazenda/${id}`);
  return data;
};

export const createFarm = async (input: FarmInput): Promise<Farm> => {
  const { data } = await api.post("/fazenda", buildFarmPayload(input));
  return data;
};

export const updateFarm = async (id: string | number, input: FarmInput): Promise<Farm> => {
  const { data } = await api.put(`/fazenda/${id}`, buildFarmPayload(input));
  return data;
};

export const deleteFarm = async (id: string | number): Promise<void> => {
  await api.delete(`/fazenda/${id}`);
};

export const deactivateFarm = async (id: string | number): Promise<Farm> => {
  const { data } = await api.patch(`/fazenda/${id}/desativar`);
  return data;
};

export const activateFarm = async (id: string | number): Promise<Farm> => {
  const { data } = await api.patch(`/fazenda/${id}/ativar`);
  return data;
};

// ─── TALHÃO ──────────────────────────────────────────────────────────────────

export const fetchTalhoesByFazenda = async (
  idFazenda: number,
  page = 1,
  pageSize = 50
): Promise<{ data: Talhao[]; count: number }> => {
  const { data } = await api.get(`/talhao/fazenda/${idFazenda}`, {
    params: { page, pageSize },
  });
  return data;
};

export const fetchTalhaoResumo = async (idFazenda: number): Promise<TalhaoResumo> => {
  const { data } = await api.get(`/talhao/fazenda/${idFazenda}/resumo`);
  return data;
};

export const fetchResumoTalhoes = fetchTalhaoResumo; // alias de compatibilidade

export const fetchTalhaoMapa = async (idFazenda: number): Promise<TalhaoMapaFeatureCollection> => {
  const { data } = await api.get(`/talhao/fazenda/${idFazenda}/mapa`);
  return data;
};

export const fetchTalhaoById = async (id: number): Promise<Talhao> => {
  const { data } = await api.get(`/talhao/${id}`);
  return data;
};

export const createTalhao = async (
  talhaoData: CreateTalhaoInput
): Promise<Talhao> => {
  const { data } = await api.post("/talhao", talhaoData);
  return data;
};

export const updateTalhao = async (
  id: number,
  talhaoData: Partial<CreateTalhaoInput>
): Promise<Talhao> => {
  const { data } = await api.put(`/talhao/${id}`, talhaoData);
  return data;
};

export const deleteTalhao = async (id: number): Promise<void> => {
  await api.delete(`/talhao/${id}`);
};

export const deactivateTalhao = async (id: number): Promise<Talhao> => {
  const { data } = await api.patch(`/talhao/${id}/desativar`);
  return data;
};

export const activateTalhao = async (id: number): Promise<Talhao> => {
  const { data } = await api.patch(`/talhao/${id}/ativar`);
  return data;
};

// ─── CULTIVAR ─────────────────────────────────────────────────────────────────

const CULTIVAR_FIELDS: readonly (keyof CreateCultivarPayload)[] = [
  "nomeCientifico", "nomePopular", "tipoPlanta", "tipoSolo", "phSolo",
  "dataPlantioInicio", "dataPlantioFim", "periodoDias", "mmAgua",
  "aduboNitrogenio", "aduboFosforo", "aduboPotassio", "aduboCalcio", "aduboMagnesio",
  "tempoCicloDias", "densidadePlantio", "densidadeColheita", "observacao",
  "idPraga", "idFornecedor",
];

const PRAGA_FIELDS: readonly (keyof CreatePragaPayload)[] = [
  "nomeCientifico", "nomeComum", "descricao",
];

/**
 * Monta o corpo aceito pelo CreateCultivarDto.
 * - Envia somente campos do DTO (whitelist + forbidNonWhitelisted → 400 em extras).
 * - Omite vazios/NaN (0 é mantido: é um valor válido).
 * - `praga` aninhada só vai se tiver nome científico e comum; nesse caso `idPraga`
 *   é descartado (o back-end já ignora, mas evitamos ambiguidade).
 */
export const buildCultivarPayload = (input: FormInput<CreateCultivarPayload>) => {
  const payload = pickDefined<CreateCultivarPayload>(input, CULTIVAR_FIELDS);
  if (input.praga) {
    const praga = pickDefined<CreatePragaPayload>(input.praga, PRAGA_FIELDS);
    if (praga.nomeCientifico && praga.nomeComum) {
      payload.praga = praga;
      delete payload.idPraga;
    }
  }
  return payload;
};

/**
 * Lista as cultivares do usuário logado.
 * O back-end pagina em 10 por padrão → pedimos 100. O filtro vai em `options.where`.
 */
export const fetchCultivares = async (
  filtro?: CultivarFiltro,
  page = 1,
  pageSize = 100
): Promise<{ data: Cultivar[]; count: number }> => {
  const params: Record<string, any> = { page, pageSize };
  const where: Record<string, string> = {};
  if (filtro?.tipoPlanta) where.tipoPlanta = String(filtro.tipoPlanta);
  if (filtro?.nomePopular?.trim()) where.nomePopular = filtro.nomePopular.trim();
  if (filtro?.nomeCientifico?.trim()) where.nomeCientifico = filtro.nomeCientifico.trim();
  if (Object.keys(where).length > 0) params.options = JSON.stringify({ where });
  const { data } = await api.get("/cultivar/lista", { params });
  return data;
};

export const createCultivar = async (
  cultivarData: FormInput<CreateCultivarPayload>
): Promise<Cultivar> => {
  const { data } = await api.post("/cultivar", buildCultivarPayload(cultivarData));
  return data;
};

/**
 * Atualiza uma cultivar (PUT genérico do CrudController: o body vai direto ao Prisma).
 * Por isso NUNCA enviamos o objeto aninhado `praga` aqui — para criar uma praga nova
 * numa edição, use `createPraga` e envie o `idPraga` retornado.
 * `idPraga`/`idFornecedor` aceitam `null` explícito para remover o vínculo.
 */
export const updateCultivar = async (
  id: string | number,
  cultivarData: FormInput<CreateCultivarPayload>
): Promise<Cultivar> => {
  const payload: Record<string, unknown> = buildCultivarPayload({ ...cultivarData, praga: null });
  if (cultivarData.idPraga === null) payload.idPraga = null;
  if (cultivarData.idFornecedor === null) payload.idFornecedor = null;
  const { data } = await api.put(`/cultivar/${id}`, payload);
  return data;
};

export const deleteCultivar = async (id: string | number): Promise<void> => {
  await api.delete(`/cultivar/${id}`);
};

// ─── PRAGA ───────────────────────────────────────────────────────────────────

/**
 * Lista as pragas cadastradas. Usa a rota genérica `GET /praga` SEM paginação:
 * o parâmetro `paginate` chega como string no back-end e quebraria o `take` do Prisma.
 */
export const fetchPragas = async (): Promise<{ data: Praga[]; count: number }> => {
  const { data } = await api.get("/praga");
  return data;
};

export const createPraga = async (pragaData: FormInput<CreatePragaPayload>): Promise<Praga> => {
  const { data } = await api.post("/praga", pickDefined<CreatePragaPayload>(pragaData, PRAGA_FIELDS));
  return data;
};

// ─── PLANTIO ─────────────────────────────────────────────────────────────────

/** Entrada de formulário: aceita `null` nos campos (eles são removidos antes do envio). */
type FormInput<T> = { [K in keyof T]?: T[K] | null };

/**
 * Remove chaves com valor `undefined`, `null`, `""` ou `NaN` e mantém apenas as
 * chaves permitidas. Necessário porque o ValidationPipe do back-end usa
 * `whitelist` + `forbidNonWhitelisted` (campos extras retornam 400).
 */
const pickDefined = <T extends object>(source: FormInput<T>, allowed: readonly (keyof T)[]): T => {
  const out: Partial<T> = {};
  for (const key of allowed) {
    const value = source[key] as unknown;
    if (value === undefined || value === null) continue;
    if (typeof value === "string" && value.trim() === "") continue;
    if (typeof value === "number" && !isFinite(value)) continue;
    out[key] = (typeof value === "string" ? value.trim() : value) as T[keyof T];
  }
  return out as T;
};

/** Converte Date/ISO em "YYYY-MM-DD" (formato pedido pelos DTOs de operação/aplicação). */
export const toApiDate = (value: string | Date): string => {
  if (value instanceof Date) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, "0");
    const d = String(value.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  return value.slice(0, 10);
};

const PLANTIO_FIELDS: readonly (keyof CreatePlantioPayload)[] = [
  "idCultivar", "idFazenda", "idTalhao", "idAnaliseSolo", "dataPlantio", "dataEmergencia",
  "dataPrevistaColheita", "dataMaturacao", "areaPlantada", "densidadePlanejada",
  "densidadePlantioReal", "mmAguaAplicado", "phSoloInicial", "umidadeSoloInicial",
  "loteSemente", "taxaGerminacao", "tratamentoSemente", "profundidadeSemeadura",
  "espacamentoEntreLinhas", "orientacaoTransplantio", "irrigacaoVolume", "irrigacaoDuracao",
  "aduboNitrogenioDose", "aduboNitrogenioUnidade", "aduboFosforoDose", "aduboFosforoUnidade",
  "aduboPotassioDose", "aduboPotassioUnidade", "defensivoUtilizado", "doseDefensivo",
  "unidadeDefensivo", "rendimentoEstimado", "custoSemente", "custoFertilizante",
  "custoDefensivo", "custoCombustivel", "custoOutros", "custoTotal", "statusPlantio",
  "observacao", "ativo",
];

export const buildPlantioPayload = (input: FormInput<CreatePlantioPayload>) =>
  pickDefined<CreatePlantioPayload>(input, PLANTIO_FIELDS);

export const createPlantio = async (plantioData: FormInput<CreatePlantioPayload>): Promise<Plantio> => {
  const { data } = await api.post("/plantio", buildPlantioPayload(plantioData));
  return data;
};

export const fetchPlantiosByFazenda = async (
  fazendaId: number,
  tipoPlanta: TipoPlanta | string
): Promise<PlantioListResponse> => {
  const { data } = await api.get(
    `/plantio/fazenda/${fazendaId}/tipo-planta/${tipoPlanta}`
  );
  return data;
};

export const fetchPlantiosByFazendaFiltro = async (
  fazendaId: number,
  options?: PlantioFiltro,
  page = 1,
  pageSize = 20
): Promise<PlantioListResponse> => {
  const params: Record<string, any> = { page, pageSize };
  if (options && Object.keys(options).length > 0) {
    // O service do back-end lê os filtros de `options.where` (não da raiz do JSON).
    params.options = JSON.stringify({ where: options });
  }
  const { data } = await api.get(`/plantio/fazenda/${fazendaId}`, { params });
  return data;
};

/**
 * Busca um plantio pelo ID (rota genérica do CrudController).
 * Usado para reler o status, que o back-end altera sozinho ao registrar
 * operações (PREPARO_SOLO/SEMEADURA → EXECUTADO/EM_MONITORAMENTO; COLHEITA → CONCLUIDO).
 */
export const fetchPlantioById = async (plantioId: number): Promise<Plantio> => {
  const { data } = await api.get(`/plantio/${plantioId}`);
  return data;
};

export const updatePlantio = async (plantioId: number, plantioData: any) => {
  const { data } = await api.put(`/plantio/${plantioId}`, plantioData);
  return data;
};

export const updateStatusPlantio = async (
  plantioId: number,
  statusPlantio: StatusPlantio
): Promise<Plantio> => {
  const { data } = await api.patch(`/plantio/${plantioId}/status`, {
    statusPlantio,
  });
  return data;
};

export const deletePlantio = async (plantioId: number): Promise<void> => {
  await api.delete(`/plantio/${plantioId}`);
};

/** Custo por safra (ano civil da data de plantio). Exige plano Premium → 403 nos demais. */
export const fetchCustoPorSafra = async (idFazenda: number, ano: number): Promise<CustoSafra> => {
  const { data } = await api.get(`/plantio/fazenda/${idFazenda}/custo-safra`, {
    params: { ano },
  });
  return data;
};

// ─── OPERAÇÃO DE PLANTIO ─────────────────────────────────────────────────────
// Exige plano Pro ou Premium (403 no Básico).

const OPERACAO_FIELDS: readonly (keyof CreateOperacaoPlantioPayload)[] = [
  "idPlantio", "idTalhao", "tipoEtapa", "dataInicio", "dataFim", "areaHa", "custoTotal", "observacao",
];

export const buildOperacaoPayload = (input: FormInput<CreateOperacaoPlantioPayload>) => {
  const payload = pickDefined<CreateOperacaoPlantioPayload>(input, OPERACAO_FIELDS);
  if (payload.dataInicio) payload.dataInicio = toApiDate(payload.dataInicio);
  if (payload.dataFim) payload.dataFim = toApiDate(payload.dataFim);
  return payload;
};

export const fetchOperacoesByPlantio = async (
  idPlantio: number
): Promise<OperacaoPlantio[]> => {
  const { data } = await api.get(`/operacao-plantio/plantio/${idPlantio}`);
  return data;
};

export const createOperacaoPlantio = async (
  operacaoData: FormInput<CreateOperacaoPlantioPayload>
): Promise<OperacaoPlantio> => {
  const { data } = await api.post("/operacao-plantio", buildOperacaoPayload(operacaoData));
  return data;
};

export const updateOperacaoPlantio = async (
  id: number,
  operacaoData: any
): Promise<OperacaoPlantio> => {
  const { data } = await api.put(`/operacao-plantio/${id}`, operacaoData);
  return data;
};

export const deleteOperacaoPlantio = async (id: number): Promise<void> => {
  await api.delete(`/operacao-plantio/${id}`);
};

// ─── APLICAÇÃO ───────────────────────────────────────────────────────────────
// Exige plano Pro ou Premium (403 no Básico).

const APLICACAO_FIELDS: readonly (keyof CreateAplicacaoPayload)[] = [
  "idOperacaoPlantio", "idProdutosEstoque", "tipo", "nomeProduto", "dosePorHa",
  "unidadeDose", "custoAplicacao", "dataAplicacao", "observacao",
];

export const buildAplicacaoPayload = (input: FormInput<CreateAplicacaoPayload>) => {
  const payload = pickDefined<CreateAplicacaoPayload>(input, APLICACAO_FIELDS);
  if (payload.dataAplicacao) payload.dataAplicacao = toApiDate(payload.dataAplicacao);
  return payload;
};

export const fetchAplicacoesByOperacao = async (
  idOperacaoPlantio: number
): Promise<Aplicacao[]> => {
  const { data } = await api.get(
    `/aplicacao-plantio/operacao/${idOperacaoPlantio}`
  );
  return data;
};

export const createAplicacao = async (
  aplicacaoData: FormInput<CreateAplicacaoPayload>
): Promise<Aplicacao> => {
  const { data } = await api.post("/aplicacao-plantio", buildAplicacaoPayload(aplicacaoData));
  return data;
};

export const deleteAplicacao = async (id: number): Promise<void> => {
  await api.delete(`/aplicacao-plantio/${id}`);
};

// ─── PRODUTO DE ESTOQUE ───────────────────────────────────────────────────────

export const fetchEstoqueByFazenda = async (
  idFazenda: number
): Promise<{ data: ProdutoEstoque[]; count: number }> => {
  const { data } = await api.get(`/produto-estoque/fazenda/${idFazenda}`);
  return data;
};

export const createProdutoEstoque = async (
  produtoData: any
): Promise<ProdutoEstoque> => {
  const { data } = await api.post("/produto-estoque", produtoData);
  return data;
};

export const updateProdutoEstoque = async (
  id: number,
  produtoData: any
): Promise<ProdutoEstoque> => {
  const { data } = await api.put(`/produto-estoque/${id}`, produtoData);
  return data;
};

export const deleteProdutoEstoque = async (id: number): Promise<void> => {
  await api.delete(`/produto-estoque/${id}`);
};

// ─── FORNECEDOR ───────────────────────────────────────────────────────────────

export const fetchFornecedores = async (): Promise<{
  data: Fornecedor[];
  count: number;
}> => {
  // O back-end pagina em 10 por padrão → pedimos 100 para o seletor de fornecedor.
  const { data } = await api.get("/fornecedor/lista", { params: { page: 1, pageSize: 100 } });
  return data;
};

export const createFornecedor = async (
  fornecedorData: any
): Promise<Fornecedor> => {
  const { data } = await api.post("/fornecedor", fornecedorData);
  return data;
};

export const updateFornecedor = async (
  id: number,
  fornecedorData: any
): Promise<Fornecedor> => {
  const { data } = await api.put(`/fornecedor/${id}`, fornecedorData);
  return data;
};

export const deleteFornecedor = async (id: number): Promise<void> => {
  await api.delete(`/fornecedor/${id}`);
};

// ─── ANÁLISE DE SOLO ─────────────────────────────────────────────────────────

export const createAnaliseSolo = async (analiseData: any) => {
  const { data } = await api.post("/analise-solo", analiseData);
  return data;
};

/** Lista as análises de solo do usuário logado (paginadas em 10 por padrão → 100). */
export const fetchAnalisesSolo = async (): Promise<{ data: AnaliseSolo[]; count: number }> => {
  const { data } = await api.get("/analise-solo/lista", { params: { page: 1, pageSize: 100 } });
  return data;
};

export const getAnaliseSoloById = async (id: number) => {
  const { data } = await api.get(`/analise-solo/${id}`);
  return data;
};

export const updateAnaliseSolo = async (id: number, analiseData: any) => {
  const { data } = await api.put(`/analise-solo/${id}`, analiseData);
  return data;
};

export const deleteAnaliseSolo = async (id: number): Promise<void> => {
  await api.delete(`/analise-solo/${id}`);
};

export const getCalculoCalagem = async (idPlantio: number) => {
  const { data } = await api.get(`/analise-solo/calagem/${idPlantio}`);
  return data;
};

export const getCalculoAdubacao = async (idPlantio: number) => {
  const { data } = await api.get(`/analise-solo/adubacao/${idPlantio}`);
  return data;
};

export const getComparativoNutrientes = async (idPlantio: number) => {
  const { data } = await api.get(
    `/analise-solo/comparativo-nutrientes/${idPlantio}`
  );
  return data;
};

// ─── DASHBOARD ───────────────────────────────────────────────────────────────

export const fetchClima = async (city = "ARINOS", state = "MG", country = "BR") => {
  const { data } = await api.get(
    `/dashboard/clima?city=${city}&state=${state}&country=${country}`
  );
  return data;
};

export const fetchCotacao = async (symbol: string) => {
  const { data } = await api.get(`/dashboard/cotacao-bolsa?symbol=${symbol}`);
  return data;
};

export const fetchNoticia = async (query: string, size = 5) => {
  const { data } = await api.get(
    `/dashboard/noticias?query=${query}&size=${size}`
  );
  return data;
};
