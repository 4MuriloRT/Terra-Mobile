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

export const fetchCultivares = async (): Promise<{ data: Cultivar[]; count: number }> => {
  const { data } = await api.get("/cultivar/lista");
  return data;
};

export const createCultivar = async (
  cultivarData: Omit<Cultivar, "id">
): Promise<Cultivar> => {
  const { data } = await api.post("/cultivar", cultivarData);
  return data;
};

export const updateCultivar = async (
  id: string,
  cultivarData: Partial<Omit<Cultivar, "id">>
): Promise<Cultivar> => {
  const { data } = await api.put(`/cultivar/${id}`, cultivarData);
  return data;
};

export const deleteCultivar = async (id: string): Promise<void> => {
  await api.delete(`/cultivar/${id}`);
};

// ─── PLANTIO ─────────────────────────────────────────────────────────────────

export const createPlantio = async (plantioData: any) => {
  const { data } = await api.post("/plantio", plantioData);
  return data;
};

export const fetchPlantiosByFazenda = async (
  fazendaId: number,
  tipoPlanta: string
) => {
  const { data } = await api.get(
    `/plantio/fazenda/${fazendaId}/tipo-planta/${tipoPlanta}`
  );
  return data; // { data: Plantio[], count }
};

export const fetchPlantiosByFazendaFiltro = async (
  fazendaId: number,
  options?: Record<string, any>,
  page = 1,
  pageSize = 20
) => {
  const params: Record<string, any> = { page, pageSize };
  if (options && Object.keys(options).length > 0) {
    params.options = JSON.stringify(options);
  }
  const { data } = await api.get(`/plantio/fazenda/${fazendaId}`, { params });
  return data; // { data: Plantio[], count }
};

export const updatePlantio = async (plantioId: number, plantioData: any) => {
  const { data } = await api.put(`/plantio/${plantioId}`, plantioData);
  return data;
};

export const updateStatusPlantio = async (
  plantioId: number,
  statusPlantio: StatusPlantio
) => {
  const { data } = await api.patch(`/plantio/${plantioId}/status`, {
    statusPlantio,
  });
  return data;
};

export const deletePlantio = async (plantioId: number): Promise<void> => {
  await api.delete(`/plantio/${plantioId}`);
};

export const fetchCustoPorSafra = async (idFazenda: number, ano: number) => {
  const { data } = await api.get(`/plantio/fazenda/${idFazenda}/custo-safra`, {
    params: { ano },
  });
  return data;
};

// ─── OPERAÇÃO DE PLANTIO ─────────────────────────────────────────────────────

export const fetchOperacoesByPlantio = async (
  idPlantio: number
): Promise<OperacaoPlantio[]> => {
  const { data } = await api.get(`/operacao-plantio/plantio/${idPlantio}`);
  return data;
};

export const createOperacaoPlantio = async (
  operacaoData: any
): Promise<OperacaoPlantio> => {
  const { data } = await api.post("/operacao-plantio", operacaoData);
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

export const fetchAplicacoesByOperacao = async (
  idOperacaoPlantio: number
): Promise<Aplicacao[]> => {
  const { data } = await api.get(
    `/aplicacao-plantio/operacao/${idOperacaoPlantio}`
  );
  return data;
};

export const createAplicacao = async (aplicacaoData: any): Promise<Aplicacao> => {
  const { data } = await api.post("/aplicacao-plantio", aplicacaoData);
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
  const { data } = await api.get("/fornecedor/lista");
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
