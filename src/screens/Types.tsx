// src/screens/Types.tsx
// Tipos TypeScript espelhando os modelos do back-end (Prisma schema)

// ─── FAZENDA ─────────────────────────────────────────────────────────────────
export type Farm = {
  id: string | number;
  nome: string;
  latitude: number;
  longitude: number;
  areaTotal?: number | null;
  cnpj?: string | null;
  soloPredominante?: string | null;
  cultivoPredominante?: string | null;
  municipio: string;
  uf: string;
  ativo: boolean;
};

// ─── GEOJSON & GEOMETRIA ──────────────────────────────────────────────────────
export type GeoJsonPolygon = {
  type: "Polygon";
  coordinates: [number, number][][]; // [[[lng, lat], [lng, lat], ...]]
};

// ─── TALHÃO ──────────────────────────────────────────────────────────────────
export type Talhao = {
  id: number;
  idFazenda: number;
  nome: string;
  areaHa: number;
  geometria?: GeoJsonPolygon | Record<string, unknown>;
  observacao?: string;
  ativo: boolean;
};

export type CreateTalhaoInput = {
  idFazenda: number;
  nome: string;
  areaHa: number;
  geometria?: GeoJsonPolygon | Record<string, unknown>;
  observacao?: string;
  ativo?: boolean;
};

export type TalhaoResumo = {
  areaTotalHa: number;
  totalTalhoes: number;
  talhoes: {
    id: number;
    nome: string;
    areaHa: number;
  }[];
};

export type TalhaoMapaFeatureCollection = {
  type: "FeatureCollection";
  features: {
    type: "Feature";
    geometry: GeoJsonPolygon;
    properties: {
      id: number;
      nome: string;
      areaHa: number;
    };
  }[];
};

// ─── ZONA DE MANEJO ──────────────────────────────────────────────────────────
export type ZonaManejo = {
  id: number;
  idFazenda: number;
  idTalhao?: number;
  nome: string;
  descricao?: string;
  tipo?: string;
  geometria: Record<string, unknown>; // GeoJSON
  cor?: string;
  ativo: boolean;
};

// ─── CULTIVAR ────────────────────────────────────────────────────────────────
export type TipoPlanta =
  | "SOJA"
  | "MILHO"
  | "FEIJAO"
  | "ARROZ"
  | "CAFE"
  | "ALGODAO"
  | "BANANA"
  | "LARANJA";

export type TipoSolo =
  | "ARENOSO"
  | "ARGILOSO"
  | "SILTOSO"
  | "MISTO"
  | "HUMIFERO"
  | "CALCARIO"
  | "GLEISSOLO"
  | "LATOSSOLO"
  | "CAMBISSOLO"
  | "ORGANOSSOLO"
  | "NEOSSOLO"
  | "PLANOSSOLO"
  | "VERTISSOLO";

// ─── PRAGA ───────────────────────────────────────────────────────────────────
export type Praga = {
  id: number;
  nomeCientifico: string;
  nomeComum: string;
  descricao?: string | null;
};

/** Body de POST /praga e do objeto aninhado `praga` em POST /cultivar. */
export type CreatePragaPayload = {
  nomeCientifico: string;
  nomeComum: string;
  descricao?: string;
};

export interface Cultivar {
  id: number | string;
  nomeCientifico: string;
  nomePopular: string;
  tipoPlanta: string;
  tipoSolo: string;
  observacao: string;
  phSolo: number;
  dataPlantioInicio: string;
  dataPlantioFim: string;
  periodoDias: number;
  mmAgua?: number;
  aduboNitrogenio: number;
  aduboFosforo: number;
  aduboPotassio: number;
  aduboCalcio: number;
  aduboMagnesio: number;
  tempoCicloDias: number;
  densidadePlantio?: number;
  densidadeColheita?: number;
  /** Retornado pelo back-end (include). `idPraga`/`idFornecedor` NÃO são expostos no modelo. */
  praga?: Praga | null;
  fornecedor?: CultivarFornecedor | null;
  idUsuario?: number;
}

export type CultivarFornecedor = {
  id: number;
  razaoSocial: string;
  nomeFantasia?: string | null;
  cnpj?: string;
  email?: string | null;
  telefone?: string | null;
};

/**
 * Body aceito pelo CreateCultivarDto (POST /cultivar). Envie somente estes campos.
 * - `periodoDias` e `tempoCicloDias` são inteiros (Int no Prisma).
 * - Informe `idPraga` (praga existente) OU `praga` (cria uma nova e vincula);
 *   se ambos forem enviados, o back-end usa a praga aninhada.
 */
export type CreateCultivarPayload = {
  nomeCientifico: string;
  nomePopular: string;
  tipoPlanta: TipoPlanta;
  tipoSolo: TipoSolo;
  phSolo: number;
  dataPlantioInicio: string; // ISO
  dataPlantioFim: string; // ISO
  periodoDias: number;
  mmAgua: number;
  aduboNitrogenio: number; // kg/ha
  aduboFosforo: number;
  aduboPotassio: number;
  aduboCalcio?: number;
  aduboMagnesio?: number;
  tempoCicloDias: number;
  densidadePlantio: number; // plantas/ha
  densidadeColheita: number;
  observacao?: string;
  idPraga?: number;
  idFornecedor?: number;
  praga?: CreatePragaPayload;
};

/** Filtros de GET /cultivar/lista (enviados em `options.where`). */
export type CultivarFiltro = {
  tipoPlanta?: TipoPlanta | string;
  nomePopular?: string;
  nomeCientifico?: string;
};

// ─── PLANTIO ─────────────────────────────────────────────────────────────────
// Hierarquia: Plantio (1) ──< OperacaoPlantio (N) ──< Aplicacao (N)
//
// Atenção (contrato do back-end): o PlantioModel não expõe `idTalhao`/`talhao`
// e o OperacaoPlantioModel não expõe `talhao` (só `idTalhao`). Por isso esses
// campos são opcionais e o app resolve o nome do talhão pela lista da fazenda.
export type Plantio = {
  id: number;
  idCultivar: number;
  idFazenda: number;
  idTalhao?: number;
  idAnaliseSolo?: number;
  dataPlantio: string;
  dataEmergencia?: string;
  dataPrevistaColheita?: string;
  dataMaturacao?: string;
  areaPlantada: number;
  densidadePlanejada: number;
  densidadePlantioReal: number;
  phSoloInicial?: number;
  umidadeSoloInicial?: number;
  espacamentoEntreLinhas?: number;
  loteSemente?: string;
  taxaGerminacao?: number;
  tratamentoSemente?: string;
  profundidadeSemeadura?: number;
  orientacaoTransplantio?: string;
  mmAguaAplicado: number;
  irrigacaoVolume?: number;
  irrigacaoDuracao?: number;
  aduboNitrogenioDose?: number;
  aduboNitrogenioUnidade?: string;
  aduboPotassioDose?: number;
  aduboPotassioUnidade?: string;
  aduboFosforoDose?: number;
  aduboFosforoUnidade?: string;
  defensivoUtilizado?: string;
  doseDefensivo?: number;
  unidadeDefensivo?: string;
  rendimentoEstimado?: number;
  custoSemente?: number;
  custoFertilizante?: number;
  custoDefensivo?: number;
  custoCombustivel?: number;
  custoOutros?: number;
  custoTotal?: number;
  statusPlantio: StatusPlantio;
  observacao?: string;
  ativo?: boolean;
  dateCreated?: string;
  cultivar?: {
    id: number;
    nomePopular: string;
    nomeCientifico?: string;
    tipoPlanta?: string;
  };
  fazenda?: {
    id: number;
    nome: string;
    municipio?: string;
    uf?: string;
  };
  talhao?: {
    id: number;
    nome: string;
  };
};

export type StatusPlantio =
  | "PLANEJADO"
  | "EXECUTADO"
  | "EM_MONITORAMENTO"
  | "CONCLUIDO";

/** Body aceito pelo CreatePlantioDto (POST /plantio). Envie somente estes campos. */
export type CreatePlantioPayload = {
  idCultivar: number;
  idFazenda: number;
  idTalhao?: number;
  idAnaliseSolo?: number;
  dataPlantio: string; // ISO (YYYY-MM-DD ou completo)
  dataEmergencia?: string;
  dataPrevistaColheita?: string;
  dataMaturacao?: string;
  areaPlantada: number;
  densidadePlanejada: number;
  densidadePlantioReal: number;
  mmAguaAplicado: number;
  phSoloInicial?: number;
  umidadeSoloInicial?: number;
  loteSemente?: string;
  taxaGerminacao?: number;
  tratamentoSemente?: string;
  profundidadeSemeadura?: number;
  espacamentoEntreLinhas?: number;
  orientacaoTransplantio?: string;
  irrigacaoVolume?: number;
  irrigacaoDuracao?: number;
  aduboNitrogenioDose?: number;
  aduboNitrogenioUnidade?: UnidadeDose | string;
  aduboFosforoDose?: number;
  aduboFosforoUnidade?: UnidadeDose | string;
  aduboPotassioDose?: number;
  aduboPotassioUnidade?: UnidadeDose | string;
  defensivoUtilizado?: string;
  doseDefensivo?: number;
  unidadeDefensivo?: UnidadeDose | string;
  rendimentoEstimado?: number;
  custoSemente?: number;
  custoFertilizante?: number;
  custoDefensivo?: number;
  custoCombustivel?: number;
  custoOutros?: number;
  custoTotal?: number;
  statusPlantio?: StatusPlantio | string;
  observacao?: string;
  ativo?: boolean;
};

/** Resposta paginada de GET /plantio/fazenda/:idFazenda */
export type PlantioListResponse = { data: Plantio[]; count: number };

/** Filtros aceitos no query param `options` de GET /plantio/fazenda/:idFazenda */
export type PlantioFiltro = {
  statusPlantio?: StatusPlantio;
  cultivarNome?: string;
};

/** GET /plantio/fazenda/:idFazenda/custo-safra?ano=YYYY (somente plano Premium) */
export type ResumoOperacaoSafra = {
  tipoEtapa: TipoEtapaOperacao;
  custoTotal: number;
  quantidade: number;
};

export type CustoSafra = {
  ano: number;
  idFazenda: number;
  custoTotalSafra: number;
  areaTotalHa: number;
  custoPorHaSafra: number;
  quantidadePlantios: number;
  resumoPorOperacao: ResumoOperacaoSafra[];
};

// ─── OPERAÇÃO DE PLANTIO ─────────────────────────────────────────────────────
export type TipoEtapaOperacao =
  | "PREPARO_SOLO"
  | "SEMEADURA"
  | "APLICACAO_DEFENSIVO"
  | "APLICACAO_FERTILIZANTE"
  | "IRRIGACAO"
  | "COLHEITA"
  | "OUTROS";

export type OperacaoPlantio = {
  id: number;
  idPlantio: number;
  idTalhao?: number;
  tipoEtapa: TipoEtapaOperacao;
  dataInicio: string;
  dataFim?: string;
  areaHa: number;
  custoTotal?: number;
  custoPorHa?: number;
  observacao?: string;
  ativo: boolean;
  talhao?: {
    id: number;
    nome: string;
    areaHa?: number;
  };
};

/**
 * Body aceito pelo CreateOperacaoPlantioDto (POST /operacao-plantio).
 * `custoPorHa` NÃO é enviado: o back-end calcula (custoTotal / areaHa).
 * `areaHa` deve ser >= 0,01 e <= área plantada do plantio.
 */
export type CreateOperacaoPlantioPayload = {
  idPlantio: number;
  idTalhao?: number;
  tipoEtapa: TipoEtapaOperacao;
  dataInicio: string; // YYYY-MM-DD
  dataFim?: string; // YYYY-MM-DD
  areaHa: number;
  custoTotal?: number;
  observacao?: string;
};

/** Etapas que recebem aplicações de insumos (nível 3 da hierarquia). */
export const ETAPAS_COM_APLICACAO: TipoEtapaOperacao[] = [
  "APLICACAO_DEFENSIVO",
  "APLICACAO_FERTILIZANTE",
];

// ─── APLICAÇÃO ───────────────────────────────────────────────────────────────
export type TipoAplicacao = "DEFENSIVO" | "FERTILIZANTE";
export type UnidadeDose = "KG_HA" | "G_HA" | "ML_HA" | "L_HA" | "TON_HA";

export type Aplicacao = {
  id: number;
  idOperacaoPlantio: number;
  idProdutosEstoque?: number;
  tipo: TipoAplicacao;
  nomeProduto?: string;
  dosePorHa: number;
  unidadeDose: UnidadeDose;
  quantidadeTotal?: number;
  custoAplicacao?: number;
  dataAplicacao: string;
  observacao?: string;
  ativo: boolean;
  produtoEstoque?: Pick<ProdutoEstoque, "id" | "nome" | "unidadeMedida">;
};

/**
 * Body aceito pelo CreateAplicacaoDto (POST /aplicacao-plantio).
 * `quantidadeTotal` NÃO é enviado: o back-end calcula (dosePorHa × areaHa da operação).
 * Informe `idProdutosEstoque` OU `nomeProduto`.
 */
export type CreateAplicacaoPayload = {
  idOperacaoPlantio: number;
  idProdutosEstoque?: number;
  tipo: TipoAplicacao;
  nomeProduto?: string;
  dosePorHa: number;
  unidadeDose: UnidadeDose;
  custoAplicacao?: number;
  dataAplicacao: string; // YYYY-MM-DD
  observacao?: string;
};

// ─── VISÃO HIERÁRQUICA (montada no app) ──────────────────────────────────────
/** Operação com suas aplicações já carregadas (lazy, ao expandir na timeline). */
export type OperacaoComAplicacoes = OperacaoPlantio & {
  aplicacoes?: Aplicacao[];
};

/** Plantio com toda a árvore de operações → aplicações. */
export type PlantioDetalhado = Plantio & {
  operacoes: OperacaoComAplicacoes[];
};

// ─── PRODUTO DE ESTOQUE ───────────────────────────────────────────────────────
export type CategoriaEstoque =
  | "DEFENSIVOS"
  | "FERTILIZANTES"
  | "SEMENTES"
  | "CONDICIONADORES"
  | "FERRAMENTAS"
  | "EQUIPAMENTOS"
  | "EMBALAGENS";

export type StatusEstoque =
  | "DISPONIVEL"
  | "EM_USO"
  | "ESGOTADO"
  | "DANIFICADO"
  | "EXPIRADO";

export type ProdutoEstoque = {
  id: number;
  descricao?: string;
  marca?: string;
  nome?: string;
  quantidade: number;
  valorUnitario: number;
  unidadeMedida: string;
  dataValidade?: string;
  categoria: CategoriaEstoque;
  status: StatusEstoque;
  idFazenda: number;
  idFornecedor: number;
  ativo: boolean;
  fornecedor?: Fornecedor;
};

// ─── FORNECEDOR ───────────────────────────────────────────────────────────────
export type Fornecedor = {
  id: number;
  cnpj: string;
  razaoSocial: string;
  nomeFantasia?: string;
  responsavel?: string;
  email?: string;
  telefone?: string;
  linkSite?: string;
  logradouro?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade?: string;
  estado?: string;
  cep?: string;
  observacao?: string;
  ativo: boolean;
};

// ─── ANÁLISE DE SOLO ─────────────────────────────────────────────────────────
export type AnaliseSolo = {
  id: number;
  idUsuario: number;
  idZonaManejo?: number;
  nomeSolo?: string;
  ph?: number;
  areaTotal?: number;
  hAi?: number;
  sb?: number;
  ctc?: number;
  v?: number;
  m?: number;
  mo?: number;
  prnt?: number;
  valorCultural?: number;
  n?: number;
  p?: number;
  k?: number;
  ativo: boolean;
};

// ─── NAVEGAÇÃO ────────────────────────────────────────────────────────────────
export type RootStackParamList = {
  Welcome: undefined;
  SignIn: undefined;
  Register: undefined;
  ForgotPassword: undefined;
  ResetPassword: { email: string };
  DashboardScreen: undefined;
  DashboardTabs: undefined;

  // Fazendas
  FazendasScreen: undefined;
  FarmDetailsScreen: { farm: Farm };
  AddFarmScreen: {
    farm?: Farm;
    selectedLocation?: {
      latitude: number;
      longitude: number;
      municipio?: string;
      uf?: string;
    };
  };
  SelectLocationScreen: {
    initialLatitude?: number;
    initialLongitude?: number;
  };

  // Talhões (novo)
  TalhoesScreen: { fazenda: Farm };
  AddTalhaoScreen: { fazendaId: number; talhao?: Talhao };

  // Cultivares
  AddCultivoScreen: { cultivar?: Cultivar };
  CultivosScreen: undefined;

  // Plantio
  PlantioScreen: undefined;
  ListPlantioScreen: { farmId: string; cultureType: string };
  SelectCultivarScreen: { farmId: string; cultureType: string };
  AddPlantioScreen: {
    farmId: string;
    cultureType: string;
    cultivarId?: string;
    plantio?: Plantio;
  };
  ResultadoAnaliseSoloScreen: { plantioId: number };
  PlantioDetailsScreen: { plantio: Plantio; fazendaNome?: string };

  // Operações de Plantio (novo)
  OperacoesScreen: { plantio: Plantio };
  AddOperacaoScreen: { plantioId: number; operacao?: OperacaoPlantio; areaMaxima: number };

  // Aplicações (novo)
  AplicacoesScreen: { operacao: OperacaoPlantio };
  AddAplicacaoScreen: { operacaoId: number; areaHa: number; aplicacao?: Aplicacao };

  // Estoque (novo)
  EstoqueScreen: { fazenda: Farm };
  AddProdutoEstoqueScreen: { fazendaId: number; produto?: ProdutoEstoque };

  // Fornecedores (novo)
  FornecedoresScreen: undefined;
  AddFornecedorScreen: { fornecedor?: Fornecedor };
};
