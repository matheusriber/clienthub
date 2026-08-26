import {
  isCustomerTemperature,
  type CustomerTemperature,
} from "@/domain/customerTemperature";
import {
  resolveBrazilLocation,
  type LocationPrecision,
} from "@/lib/brazilLocations";
import {
  addressFingerprint,
  emptyCustomerAddress,
  emptyCustomerGeolocation,
  stateNameFromCode,
  type CustomerAddress,
  type CustomerGeolocation,
  type CustomerLocation,
  type GeolocationPrecision,
  type GeolocationStatus,
} from "@/domain/customerLocation";

/** Registo de um contacto guardado (histórico). */
export interface ContactHistoricoEntry {
  id: string;
  /** Data do contacto (YYYY-MM-DD) */
  data: string;
  estrelas: number;
  resumo: string;
  /** Momento em que foi guardado na aplicação (ISO) */
  registradoEm: string;
}

export interface CustomerTemperatureHistoryEntry {
  id: string;
  previousTemperature: CustomerTemperature | null;
  temperature: CustomerTemperature;
  note: string;
  changedById: number | null;
  changedByName: string;
  createdAt: string;
}

export interface Client {
  id: number;
  nome: string;
  tipoCadastro?: "empresa" | "condominio";
  cidade: string;
  estado: string;
  segmento: string;
  unidades: number;
  mrr: number;
  nps: number;
  uso: number;
  saude: "green" | "yellow" | "red";
  csm: string;
  email: string;
  telefone: string;
  cnpj: string;
  /** Data do último contacto (YYYY-MM-DD) */
  contato: string;
  obs: string;
  desde: string;
  /** Avaliação da relação pós-contacto (1–10 estrelas). Espelha o último registo. */
  avaliacaoRelacao: number;
  /** Notas do último contacto. Espelha o último registo. */
  resumoUltimoContato: string;
  /** Histórico completo de contactos guardados (ordem cronológica de registo). */
  historicoContatos: ContactHistoricoEntry[];
  /** Temperatura comercial; nulo significa que o cliente ainda não foi classificado. */
  temperatura?: CustomerTemperature | null;
  temperaturaAtualizadaEm?: string | null;
  temperaturaAtualizadaPor?: string | null;
  historicoTemperatura?: CustomerTemperatureHistoryEntry[];
  latitude?: number | null;
  longitude?: number | null;
  precisaoLocalizacao?: LocationPrecision | null;
  localizacaoAtualizadaEm?: string | null;
  /** Fonte estruturada da localização. Campos legados acima são projeções compatíveis. */
  localizacao?: CustomerLocation;
}

/** Status operacional no radar a partir da avaliação em estrelas (último contacto). */
export function statusFromContactStars(s: number): "green" | "yellow" | "red" {
  const n = Math.min(10, Math.max(1, Math.round(s)));
  if (n >= 8) return "green";
  if (n >= 5) return "yellow";
  return "red";
}

export const contactStatusLabel: Record<"green" | "yellow" | "red", string> = {
  green: "Saudável",
  yellow: "Atenção",
  red: "Em Risco",
};

function clampStars(n: number): number {
  return Math.min(10, Math.max(1, Math.round(n)));
}

function normalizeHistoricoEntry(e: ContactHistoricoEntry): ContactHistoricoEntry {
  return {
    ...e,
    id: e.id || `h-${Math.random().toString(36).slice(2)}`,
    data: e.data || new Date().toISOString().slice(0, 10),
    estrelas: clampStars(typeof e.estrelas === "number" ? e.estrelas : 5),
    resumo: e.resumo ?? "",
    registradoEm: e.registradoEm || new Date().toISOString(),
  };
}

/** Garante campos novos em dados antigos (localStorage). */
export function normalizeClient(c: Client): Client {
  const stars =
    typeof c.avaliacaoRelacao === "number" && !Number.isNaN(c.avaliacaoRelacao)
      ? clampStars(c.avaliacaoRelacao)
      : clampStars(c.nps / 10);
  const resumo = c.resumoUltimoContato ?? "";

  let historico: ContactHistoricoEntry[] = Array.isArray(c.historicoContatos)
    ? c.historicoContatos.map(normalizeHistoricoEntry)
    : [];

  if (
    historico.length === 0 &&
    (resumo.trim().length > 0 || (c.contato && String(c.contato).trim().length > 0))
  ) {
    const d = c.contato && String(c.contato).trim().length > 0 ? c.contato : new Date().toISOString().slice(0, 10);
    historico = [
      {
        id: `mig-${c.id}`,
        data: d,
        estrelas: stars,
        resumo,
        registradoEm: `${d}T12:00:00.000Z`,
      },
    ];
  }

  let avaliacaoFinal = stars;
  let resumoFinal = resumo;
  let contatoFinal = c.contato ?? "";
  if (historico.length > 0) {
    const last = historico[historico.length - 1];
    avaliacaoFinal = clampStars(last.estrelas);
    resumoFinal = last.resumo;
    contatoFinal = last.data || contatoFinal;
  }

  const temperatura = isCustomerTemperature(c.temperatura) ? c.temperatura : null;
  const historicoTemperatura = Array.isArray(c.historicoTemperatura)
    ? c.historicoTemperatura.filter(
        (entry): entry is CustomerTemperatureHistoryEntry =>
          Boolean(entry) &&
          typeof entry.id === "string" &&
          isCustomerTemperature(entry.temperature) &&
          (entry.previousTemperature == null || isCustomerTemperature(entry.previousTemperature))
      )
    : [];
  const legacyLocation = resolveBrazilLocation(
    c.cidade ?? "",
    c.estado ?? "",
    c.latitude,
    c.longitude,
    c.precisaoLocalizacao
  );
  const rawAddress = c.localizacao?.address;
  const stateCode = String(rawAddress?.stateCode ?? c.estado ?? "")
    .trim()
    .toUpperCase()
    .slice(0, 2);
  const address: CustomerAddress = {
    ...emptyCustomerAddress(),
    postalCode: String(rawAddress?.postalCode ?? ""),
    street: String(rawAddress?.street ?? ""),
    number: String(rawAddress?.number ?? ""),
    complement: String(rawAddress?.complement ?? ""),
    neighborhood: String(rawAddress?.neighborhood ?? ""),
    city: String(rawAddress?.city ?? c.cidade ?? ""),
    state: String(rawAddress?.state ?? stateNameFromCode(stateCode)),
    stateCode,
    country: "Brasil",
  };
  const rawGeolocation = c.localizacao?.geolocation;
  const validStatuses: GeolocationStatus[] = ["PENDING", "RESOLVED", "APPROXIMATE", "FAILED"];
  const validPrecisions: GeolocationPrecision[] = [
    "EXACT_ADDRESS",
    "STREET",
    "POSTAL_CODE",
    "CITY",
    "STATE",
  ];
  const rawCoordinatesValid =
    typeof rawGeolocation?.latitude === "number" &&
    Number.isFinite(rawGeolocation.latitude) &&
    typeof rawGeolocation?.longitude === "number" &&
    Number.isFinite(rawGeolocation.longitude);
  const hasStructuredGeolocation = Boolean(c.localizacao?.geolocation);
  const geolocation: CustomerGeolocation = rawCoordinatesValid
    ? {
        latitude: rawGeolocation.latitude,
        longitude: rawGeolocation.longitude,
        status: validStatuses.includes(rawGeolocation.status)
          ? rawGeolocation.status
          : "APPROXIMATE",
        precision:
          rawGeolocation.precision && validPrecisions.includes(rawGeolocation.precision)
            ? rawGeolocation.precision
            : "CITY",
        geocodedAt: rawGeolocation.geocodedAt ?? null,
        provider: rawGeolocation.provider ?? null,
        addressFingerprint:
          rawGeolocation.addressFingerprint ?? addressFingerprint(address),
      }
    : hasStructuredGeolocation
      ? {
          ...emptyCustomerGeolocation(),
          status:
            rawGeolocation?.status === "PENDING" || rawGeolocation?.status === "FAILED"
              ? rawGeolocation.status
              : "FAILED",
          geocodedAt: rawGeolocation?.geocodedAt ?? null,
          provider: rawGeolocation?.provider ?? null,
          addressFingerprint:
            rawGeolocation?.addressFingerprint ?? addressFingerprint(address),
        }
      : legacyLocation
      ? {
          latitude: legacyLocation.latitude,
          longitude: legacyLocation.longitude,
          status: "APPROXIMATE",
          precision:
            legacyLocation.precision === "exact"
              ? "EXACT_ADDRESS"
              : legacyLocation.precision === "city"
                ? "CITY"
                : "STATE",
          geocodedAt:
            typeof c.localizacaoAtualizadaEm === "string" ? c.localizacaoAtualizadaEm : null,
          provider: "clienthub-legacy-migration",
          addressFingerprint: addressFingerprint(address),
        }
      : {
          ...emptyCustomerGeolocation(),
          status: address.city && address.stateCode ? "PENDING" : "FAILED",
        };
  const rawPostalCoordinates = c.localizacao?.postalCodeCoordinates;
  const postalCodeCoordinates =
    typeof rawPostalCoordinates?.latitude === "number" &&
    Number.isFinite(rawPostalCoordinates.latitude) &&
    typeof rawPostalCoordinates?.longitude === "number" &&
    Number.isFinite(rawPostalCoordinates.longitude)
      ? rawPostalCoordinates
      : null;
  const localizacao: CustomerLocation = {
    address,
    geolocation,
    postalCodeCoordinates,
  };

  return {
    ...c,
    tipoCadastro: c.tipoCadastro === "empresa" ? "empresa" : "condominio",
    contato: contatoFinal,
    avaliacaoRelacao: avaliacaoFinal,
    resumoUltimoContato: resumoFinal,
    historicoContatos: historico,
    temperatura,
    temperaturaAtualizadaEm:
      typeof c.temperaturaAtualizadaEm === "string" ? c.temperaturaAtualizadaEm : null,
    temperaturaAtualizadaPor:
      typeof c.temperaturaAtualizadaPor === "string" ? c.temperaturaAtualizadaPor : null,
    historicoTemperatura,
    cidade: address.city,
    estado: address.stateCode,
    latitude: geolocation.latitude,
    longitude: geolocation.longitude,
    precisaoLocalizacao:
      geolocation.precision === "EXACT_ADDRESS" ||
      geolocation.precision === "STREET" ||
      geolocation.precision === "POSTAL_CODE"
        ? "exact"
        : geolocation.precision === "STATE"
          ? "state"
          : geolocation.latitude != null
            ? "city"
            : null,
    localizacaoAtualizadaEm:
      typeof c.localizacaoAtualizadaEm === "string" ? c.localizacaoAtualizadaEm : null,
    localizacao,
  };
}

export function newContactHistoricoId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `h-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function newTemperatureHistoryId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `temperature-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/** Tópicos/checklist partilhados entre Solicitações e Implantação */
export interface KanbanTopic {
  id: string;
  text: string;
  done: boolean;
}

export interface Ticket {
  id: number;
  title: string;
  client: string;
  type: string;
  priority: string;
  csm: string;
  status: "open" | "progress" | "done";
  /** Resumo / descrição (visível no cartão e no painel) */
  desc: string;
  date: string;
  checklist: KanbanTopic[];
  /** Ordem dentro da coluna de status */
  order: number;
}

export interface NpsResponse {
  id: number;
  client: string;
  name: string;
  score: number;
  comment: string;
  date: string;
}

export const seedClients: Client[] = [
  { id: 1, nome: "Residencial Jardins", cidade: "São Paulo", estado: "SP", segmento: "residencial", unidades: 320, mrr: 9200, nps: 87, uso: 94, saude: "green", csm: "Ana Lima", email: "sindico@jardins.com", telefone: "(11)99111-1111", cnpj: "11.222.333/0001-44", contato: "2026-03-22", obs: "Cliente VIP. Renovação em Junho.", desde: "2022-03-01", avaliacaoRelacao: 9, resumoUltimoContato: "Reunião mensal presencial: cliente satisfeito, combinada renovação e roadmap Q3.", historicoContatos: [] },
  { id: 2, nome: "Condomínio Alto da Serra", cidade: "Campinas", estado: "SP", segmento: "residencial", unidades: 280, mrr: 8400, nps: 91, uso: 88, saude: "green", csm: "Bruno Costa", email: "adm@altoserra.com", telefone: "(19)98222-2222", cnpj: "22.333.444/0001-55", contato: "2026-03-21", obs: "", desde: "2022-05-15", avaliacaoRelacao: 10, resumoUltimoContato: "Videochamada: aprovaram novos módulos; feedback muito positivo.", historicoContatos: [] },
  { id: 3, nome: "Edifício Panorama", cidade: "Rio de Janeiro", estado: "RJ", segmento: "comercial", unidades: 250, mrr: 7800, nps: 83, uso: 92, saude: "green", csm: "Ana Lima", email: "panorama@rj.com", telefone: "(21)97333-3333", cnpj: "33.444.555/0001-66", contato: "2026-03-20", obs: "", desde: "2021-11-01", avaliacaoRelacao: 8, resumoUltimoContato: "Visita técnica OK; pequenos ajustes de relatório pedidos para abril.", historicoContatos: [] },
  { id: 4, nome: "Torres do Parque", cidade: "Belo Horizonte", estado: "MG", segmento: "misto", unidades: 310, mrr: 7200, nps: 67, uso: 71, saude: "yellow", csm: "Carla Souza", email: "torres@bh.com", telefone: "(31)96444-4444", cnpj: "44.555.666/0001-77", contato: "2026-03-17", obs: "Síndico trocou. Requer reapresentação.", desde: "2022-01-20", avaliacaoRelacao: 6, resumoUltimoContato: "Novo síndico: alinhar expectativas e reapresentar valor na próxima visita.", historicoContatos: [] },
  { id: 5, nome: "Residencial Vila Nova", cidade: "Curitiba", estado: "PR", segmento: "residencial", unidades: 190, mrr: 6900, nps: 31, uso: 45, saude: "red", csm: "Bruno Costa", email: "vilanv@pr.com", telefone: "(41)95555-5555", cnpj: "55.666.777/0001-88", contato: "2026-03-10", obs: "URGENTE: inadimplência no sistema, NPS crítico.", desde: "2023-02-10", avaliacaoRelacao: 3, resumoUltimoContato: "Chamado tenso: cobrança de correções urgentes na cobrança e relatórios.", historicoContatos: [] },
  { id: 6, nome: "Condomínio das Flores", cidade: "Porto Alegre", estado: "RS", segmento: "residencial", unidades: 240, mrr: 6500, nps: 78, uso: 86, saude: "green", csm: "Carla Souza", email: "flores@rs.com", telefone: "(51)94666-6666", cnpj: "66.777.888/0001-99", contato: "2026-03-22", obs: "", desde: "2022-08-05", avaliacaoRelacao: 8, resumoUltimoContato: "Check-in trimestral por e-mail; sem pendências críticas.", historicoContatos: [] },
  { id: 7, nome: "Villaggio São Paulo", cidade: "São Paulo", estado: "SP", segmento: "misto", unidades: 200, mrr: 6100, nps: 62, uso: 58, saude: "yellow", csm: "Ana Lima", email: "villaggio@sp.com", telefone: "(11)93777-7777", cnpj: "77.888.999/0001-00", contato: "2026-03-14", obs: "", desde: "2022-12-01", avaliacaoRelacao: 6, resumoUltimoContato: "Cliente pediu relatórios adicionais; prazo de entrega combinado.", historicoContatos: [] },
  { id: 8, nome: "Condomínio Ipê", cidade: "Florianópolis", estado: "SC", segmento: "residencial", unidades: 180, mrr: 5800, nps: 24, uso: 38, saude: "red", csm: "Bruno Costa", email: "ipe@sc.com", telefone: "(48)92888-8888", cnpj: "88.999.000/0001-11", contato: "2026-03-07", obs: "URGENTE: app com bug crítico, cliente ameaçando cancelar.", desde: "2023-04-01", avaliacaoRelacao: 2, resumoUltimoContato: "Ligação difícil: reclamação forte sobre bugs e prazos de suporte.", historicoContatos: [] },
  { id: 9, nome: "Residencial Horizonte", cidade: "Salvador", estado: "BA", segmento: "residencial", unidades: 220, mrr: 5500, nps: 81, uso: 89, saude: "green", csm: "Ana Lima", email: "horizonte@ba.com", telefone: "(71)91999-9999", cnpj: "99.000.111/0001-22", contato: "2026-03-19", obs: "", desde: "2021-09-15", avaliacaoRelacao: 9, resumoUltimoContato: "Almoço com síndico e administradora: relacionamento excelente.", historicoContatos: [] },
  { id: 10, nome: "Bosque da Granja", cidade: "Brasília", estado: "DF", segmento: "residencial", unidades: 195, mrr: 5200, nps: 76, uso: 83, saude: "green", csm: "Carla Souza", email: "bosque@df.com", telefone: "(61)90000-0000", cnpj: "00.111.222/0001-33", contato: "2026-03-18", obs: "", desde: "2022-07-20", avaliacaoRelacao: 8, resumoUltimoContato: "QBR por videochamada; metas de adoção no verde.", historicoContatos: [] },
  { id: 11, nome: "Portal das Artes", cidade: "Recife", estado: "PE", segmento: "comercial", unidades: 120, mrr: 3200, nps: 79, uso: 80, saude: "green", csm: "Ana Lima", email: "artes@pe.com", telefone: "(81)98111-1010", cnpj: "11.000.222/0001-33", contato: "2026-03-19", obs: "", desde: "2023-01-05", avaliacaoRelacao: 8, resumoUltimoContato: "Follow-up por e-mail; respostas rápidas do comercial do condomínio.", historicoContatos: [] },
  { id: 12, nome: "Residencial Bela Vista", cidade: "Manaus", estado: "AM", segmento: "residencial", unidades: 95, mrr: 2800, nps: 58, uso: 60, saude: "yellow", csm: "Bruno Costa", email: "belavista@am.com", telefone: "(92)97222-2020", cnpj: "22.111.333/0001-44", contato: "2026-03-13", obs: "", desde: "2023-06-01", avaliacaoRelacao: 5, resumoUltimoContato: "Reunião curta: dúvidas sobre faturação; enviar material explicativo.", historicoContatos: [] },
  { id: 13, nome: "Cond. Recanto Verde", cidade: "Fortaleza", estado: "CE", segmento: "misto", unidades: 88, mrr: 2400, nps: 28, uso: 42, saude: "red", csm: "Ana Lima", email: "recanto@ce.com", telefone: "(85)96333-3030", cnpj: "33.222.444/0001-55", contato: "2026-03-04", obs: "Cliente muito insatisfeito com suporte.", desde: "2023-08-10", avaliacaoRelacao: 2, resumoUltimoContato: "Último contacto: insatisfação explícita com tempo de resposta do suporte.", historicoContatos: [] },
];

export const seedTickets: Ticket[] = [
  {
    id: 1,
    title: "Relatório de inadimplência com erro de cálculo",
    client: "Torres do Parque",
    type: "bug",
    priority: "alta",
    csm: "Ana Lima",
    status: "open",
    desc: "Os valores estão sendo calculados incorretamente.",
    date: "2026-03-20",
    checklist: [
      { id: "tk1", text: "Reproduzir no ambiente de homolog", done: false },
      { id: "tk2", text: "Comparar com planilha de referência", done: false },
    ],
    order: 0,
  },
  {
    id: 2,
    title: "Integração com boleto não atualiza status",
    client: "Residencial Vila Nova",
    type: "bug",
    priority: "alta",
    csm: "Bruno Costa",
    status: "open",
    desc: "Status do boleto fica pendente mesmo após pagamento.",
    date: "2026-03-19",
    checklist: [],
    order: 1,
  },
  {
    id: 3,
    title: "Módulo de assembleias online",
    client: "Edifício Panorama",
    type: "melhoria",
    priority: "media",
    csm: "Ana Lima",
    status: "open",
    desc: "Cliente solicita módulo para realizar assembleias digitais.",
    date: "2026-03-18",
    checklist: [{ id: "tk3", text: "Levantar requisitos com o cliente", done: true }],
    order: 2,
  },
  {
    id: 4,
    title: "Notificações push não chegando no app",
    client: "Condomínio Ipê",
    type: "bug",
    priority: "alta",
    csm: "Bruno Costa",
    status: "open",
    desc: "Moradores não recebem notificações desde a última atualização.",
    date: "2026-03-17",
    checklist: [],
    order: 3,
  },
  {
    id: 5,
    title: "Dashboard personalizado para síndicos",
    client: "Condomínio das Flores",
    type: "melhoria",
    priority: "alta",
    csm: "Carla Souza",
    status: "progress",
    desc: "Síndico quer painel com indicadores específicos.",
    date: "2026-03-15",
    checklist: [],
    order: 0,
  },
  {
    id: 6,
    title: "Novo fluxo de aprovação de obras",
    client: "Residencial Jardins",
    type: "melhoria",
    priority: "media",
    csm: "Ana Lima",
    status: "progress",
    desc: "Fluxo atual não possui aprovação por etapas.",
    date: "2026-03-14",
    checklist: [{ id: "tk4", text: "Desenhar fluxo no Figma", done: false }],
    order: 1,
  },
  {
    id: 7,
    title: "Demora no carregamento do app Android",
    client: "Condomínio Alto da Serra",
    type: "bug",
    priority: "media",
    csm: "Bruno Costa",
    status: "progress",
    desc: "App demora mais de 10s para carregar na versão Android.",
    date: "2026-03-12",
    checklist: [],
    order: 2,
  },
  {
    id: 8,
    title: "Configuração de perfis de acesso",
    client: "Residencial Jardins",
    type: "melhoria",
    priority: "media",
    csm: "Ana Lima",
    status: "done",
    desc: "Perfis configurados conforme solicitado.",
    date: "2026-03-05",
    checklist: [{ id: "tk5", text: "Validação com o cliente", done: true }],
    order: 0,
  },
  {
    id: 9,
    title: "Erro na geração de boleto 2ª via",
    client: "Torres do Parque",
    type: "bug",
    priority: "alta",
    csm: "Carla Souza",
    status: "done",
    desc: "Corrigido na versão 2.4.1.",
    date: "2026-03-03",
    checklist: [],
    order: 1,
  },
  {
    id: 10,
    title: "Importação de planilha de moradores",
    client: "Edifício Panorama",
    type: "melhoria",
    priority: "baixa",
    csm: "Bruno Costa",
    status: "done",
    desc: "Funcionalidade implementada e testada.",
    date: "2026-02-28",
    checklist: [],
    order: 2,
  },
];

export const seedNps: NpsResponse[] = [
  { id: 1, client: "Residencial Jardins", name: "Carlos M.", score: 10, comment: "Excelente! Facilitou muito a gestão.", date: "2026-03-22" },
  { id: 2, client: "Condomínio Ipê", name: "Silvia R.", score: 2, comment: "App sempre travando, cobrança com erro.", date: "2026-03-21" },
  { id: 3, client: "Torres do Parque", name: "João P.", score: 7, comment: "Funciona bem mas faltam relatórios.", date: "2026-03-20" },
  { id: 4, client: "Residencial Vila Nova", name: "Marcia T.", score: 3, comment: "Suporte demorado, sistema instável.", date: "2026-03-19" },
  { id: 5, client: "Edifício Panorama", name: "Pedro A.", score: 9, comment: "Muito bom! Síndicos adoraram a nova interface.", date: "2026-03-18" },
  { id: 6, client: "Condomínio das Flores", name: "Ana C.", score: 10, comment: "Nota máxima. Atendimento excelente!", date: "2026-03-17" },
  { id: 7, client: "Condomínio Alto da Serra", name: "Roberto S.", score: 9, comment: "Plataforma muito intuitiva.", date: "2026-03-16" },
  { id: 8, client: "Bosque da Granja", name: "Fernanda L.", score: 8, comment: "Bom sistema, algumas melhorias seriam bem-vindas.", date: "2026-03-15" },
  { id: 9, client: "Residencial Bela Vista", name: "Paulo R.", score: 5, comment: "Atendimento poderia ser mais rápido.", date: "2026-03-14" },
  { id: 10, client: "Cond. Recanto Verde", name: "Lucia M.", score: 2, comment: "Muito insatisfeita com o suporte técnico.", date: "2026-03-13" },
];

export function calcHealth(c: Client): "green" | "yellow" | "red" {
  let score = 0;
  if (c.nps >= 70) score += 3;
  else if (c.nps >= 50) score += 2;
  else score += 0;
  if (c.uso >= 80) score += 3;
  else if (c.uso >= 60) score += 2;
  else score += 0;
  return score >= 5 ? "green" : score >= 3 ? "yellow" : "red";
}

export function fmtMRR(v: number) {
  return `R$ ${v.toLocaleString("pt-BR")}`;
}

export function fmtDate(d: string) {
  if (!d) return "—";
  const date = new Date(d + "T00:00:00");
  return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
}

/** --- Workspaces & licenças --- */

export type LicenseType = "trial" | "pro" | "enterprise";

export interface User {
  id: number;
  nome: string;
  email: string;
  /** Legado — migrado para hash no primeiro login/carregamento */
  senha?: string;
  senhaHash?: string;
  senhaSalt?: string;
}

export interface Workspace {
  id: number;
  name: string;
  ownerId: number;
  license: LicenseType;
  createdAt: string;
}

/** owner = detentor da licença; admin = acesso total; gestor = só visualização (sem editar/excluir) */
export type WorkspaceRole = "owner" | "admin" | "gestor";

export interface WorkspaceMember {
  workspaceId: number;
  userId: number;
  role: WorkspaceRole;
}

export type ImplantationChecklistItem = KanbanTopic;

export type ImplantationStatus = "progress" | "blocked" | "done";

export interface ImplantationCard {
  id: number;
  title: string;
  description: string;
  checklist: ImplantationChecklistItem[];
  status: ImplantationStatus;
  /** Ordem dentro da coluna (menor = mais acima) */
  order: number;
}

export interface WorkspaceDataSlice {
  clients: Client[];
  tickets: Ticket[];
  nps: NpsResponse[];
  implantationCards: ImplantationCard[];
}

export const seedImplantationCards: ImplantationCard[] = [
  {
    id: 1,
    title: "Kickoff e mapeamento",
    description: "Alinhar escopo com o síndico e definir cronograma.",
    checklist: [
      { id: "ic1", text: "Reunião de abertura", done: true },
      { id: "ic2", text: "Levantamento de integrações", done: false },
    ],
    status: "progress",
    order: 0,
  },
  {
    id: 2,
    title: "Treinamento da equipe",
    description: "",
    checklist: [{ id: "ic3", text: "Gravar sessão de Q&A", done: false }],
    status: "progress",
    order: 1,
  },
  {
    id: 3,
    title: "Acesso API banco (homolog)",
    description: "Aguardando liberação do TI do condomínio.",
    checklist: [],
    status: "blocked",
    order: 0,
  },
  {
    id: 4,
    title: "Go-live fase 1",
    description: "Módulos financeiro e comunicação ativos.",
    checklist: [
      { id: "ic4", text: "Checklist pós-deploy", done: true },
      { id: "ic5", text: "Comunicado aos moradores", done: true },
    ],
    status: "done",
    order: 0,
  },
];

export const seedUsers: User[] = [
  { id: 1, nome: "Administrador Demo", email: "admin@clienthub.demo", senha: "ClientHub2026!" },
  { id: 2, nome: "Utilizador Gestor", email: "gestor@clienthub.demo", senha: "ClientHub2026!" },
];

export const seedWorkspaces: Workspace[] = [
  { id: 1, name: "ClientHub Demo", ownerId: 1, license: "pro", createdAt: "2024-01-15" },
];

export const seedWorkspaceMembers: WorkspaceMember[] = [
  { workspaceId: 1, userId: 1, role: "owner" },
  { workspaceId: 1, userId: 2, role: "gestor" },
];

export function emptyWorkspaceSlice(): WorkspaceDataSlice {
  return { clients: [], tickets: [], nps: [], implantationCards: [] };
}

export function licenseLabel(l: LicenseType): string {
  const m: Record<LicenseType, string> = { trial: "Trial", pro: "Pro", enterprise: "Enterprise" };
  return m[l];
}

export function nextId<T extends { id: number }>(arr: T[]): number {
  return arr.length ? Math.max(...arr.map((x) => x.id)) + 1 : 1;
}

export function workspacesForUser(
  workspaces: Workspace[],
  members: WorkspaceMember[],
  userId: number
): Workspace[] {
  const ids = new Set(members.filter((m) => m.userId === userId).map((m) => m.workspaceId));
  return workspaces.filter((w) => ids.has(w.id));
}
