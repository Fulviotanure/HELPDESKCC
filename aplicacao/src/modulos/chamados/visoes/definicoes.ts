/**
 * Visões da lista de tickets (D-037, D-038, D-039): catálogo de colunas, formato do filtro e visões de fábrica.
 * Especificação: documentacao/modulos/02_chamados_e_painel.md, seção 5.
 * Sem dependência de servidor: usado pela inicialização, pela validação e pelas telas.
 */
import type { OrigemChamado, StatusChamado, UrgenciaChamado } from "@/generated/prisma/enums";

/** Catálogo fechado de colunas. A ordem aqui é a da lista de escolha na configuração. */
export const COLUNAS = {
  numero: { rotulo: "Nº" },
  assunto: { rotulo: "Assunto" },
  status: { rotulo: "Status" },
  solicitante: { rotulo: "Solicitante" },
  organizacao: { rotulo: "Empresa" },
  // "Agente": quem assumiu; vazio aparece como "Não assumido" (D-051).
  responsavel: { rotulo: "Agente" },
  // Retorno agendado ao cliente (D-054, D-070).
  agendadoPara: { rotulo: "Agendamento" },
  equipe: { rotulo: "Fila" },
  servico: { rotulo: "Serviço" },
  tipo: { rotulo: "Tipo" },
  origem: { rotulo: "Origem" },
  tags: { rotulo: "Tags" },
  criadoEm: { rotulo: "Criado em" },
  atualizadoEm: { rotulo: "Atualizado em" },
  aguardandoAgenteDesde: { rotulo: "Aguardando desde" },
  primeiraRespostaEm: { rotulo: "1ª resposta em" },
  resolvidoEm: { rotulo: "Resolvido em" },
  fechadoEm: { rotulo: "Fechado em" },
} as const;

export type ChaveColuna = keyof typeof COLUNAS;
export const CHAVES_COLUNAS = Object.keys(COLUNAS) as ChaveColuna[];

export const STATUS_ABERTOS = ["NOVO", "EM_ATENDIMENTO", "AGUARDANDO_CLIENTE"] as const satisfies StatusChamado[];

/** Valores especiais, resolvidos para quem está vendo a lista. */
export const FILA_ATUAL = "@fila_atual";
export const MINHAS_EQUIPES = "@minhas_equipes";
export const EU = "@eu";
export const SEM_RESPONSAVEL = "@nenhum";

/**
 * Cada filtro é uma lista de condições ligadas por E; dentro de uma condição os valores são OU.
 * Validado no servidor (validacao.ts) antes de salvar e de consultar.
 */
export type Condicao =
  | { campo: "status"; valores: StatusChamado[] }
  | { campo: "urgencia"; valores: UrgenciaChamado[] }
  | { campo: "origem"; valores: OrigemChamado[] }
  | { campo: "equipe"; valores: string[] }
  | { campo: "responsavel"; valores: string[] }
  | { campo: "servico"; valores: string[] }
  | { campo: "organizacao"; valores: string[] }
  | { campo: "solicitante"; valores: string[] }
  | { campo: "tags"; valores: string[] }
  | { campo: "interno"; valor: boolean }
  | { campo: "aguardandoAgente"; valor: boolean }
  | { campo: "novoNaFila"; valor: boolean }
  | { campo: "agendado"; valor: boolean }
  | { campo: "criadoEm" | "atualizadoEm"; ultimosDias?: number; de?: string; ate?: string };

export interface Filtro {
  condicoes: Condicao[];
}

export interface VisaoDeFabrica {
  chave: string;
  nome: string;
  filtros: Filtro;
  colunas: ChaveColuna[];
  ordenarPor: ChaveColuna;
  ordemDescendente: boolean;
  ordem: number;
  /** D-079: criada desativada (o administrador pode ativar). Sem o campo, ativa. */
  ativa?: boolean;
}

/** D-079: visões de fábrica que não aparecem como pílula na lista de tickets (Agendamentos fica só no menu lateral). */
export const VISOES_FORA_DA_LISTA: readonly string[] = ["agendamentos"];

const DO_AGENTE = { campo: "responsavel", valores: [EU] } as const satisfies Condicao;

// D-079: na lista ficam Novos, Cliente aguardando resposta, Concluídos, Finalizados e Todos. Cada agente vê nas visões só os
// tickets dele (Todos = todos os meus); os sem agente aparecem em Novos, pela fila atual. Atribuídos a mim, Urgentes e Não
// assumidos ficam desativadas (Todos e Novos já cobrem); Agendamentos fica ativa, mas só no menu lateral.
// D-068: colunas no formato do desenho (Nº, Assunto com empresa e solicitante embaixo, Status, Agente e a data da visão).
export const VISOES_DE_FABRICA: readonly VisaoDeFabrica[] = [
  {
    chave: "novos",
    nome: "Novos",
    filtros: {
      condicoes: [
        { campo: "equipe", valores: [FILA_ATUAL] },
        { campo: "responsavel", valores: [SEM_RESPONSAVEL] },
        { campo: "status", valores: [...STATUS_ABERTOS] },
      ],
    },
    colunas: ["numero", "assunto", "status", "responsavel", "criadoEm"],
    ordenarPor: "criadoEm",
    ordemDescendente: false,
    ordem: 1,
  },
  {
    chave: "atribuidos",
    nome: "Atribuídos a mim",
    filtros: { condicoes: [DO_AGENTE, { campo: "status", valores: ["EM_ATENDIMENTO", "AGUARDANDO_CLIENTE"] }] },
    colunas: ["numero", "assunto", "status", "responsavel", "atualizadoEm"],
    ordenarPor: "atualizadoEm",
    ordemDescendente: true,
    ordem: 6,
    ativa: false,
  },
  {
    chave: "aguardando-agente",
    nome: "Cliente aguardando resposta",
    filtros: { condicoes: [DO_AGENTE, { campo: "aguardandoAgente", valor: true }] },
    colunas: ["numero", "assunto", "status", "responsavel", "aguardandoAgenteDesde"],
    ordenarPor: "aguardandoAgenteDesde",
    ordemDescendente: false,
    ordem: 2,
  },
  {
    chave: "concluidos",
    nome: "Concluídos",
    filtros: { condicoes: [DO_AGENTE, { campo: "status", valores: ["RESOLVIDO"] }] },
    colunas: ["numero", "assunto", "status", "responsavel", "resolvidoEm"],
    ordenarPor: "resolvidoEm",
    ordemDescendente: true,
    ordem: 3,
  },
  {
    chave: "finalizados",
    nome: "Finalizados",
    filtros: { condicoes: [DO_AGENTE, { campo: "status", valores: ["FECHADO"] }] },
    colunas: ["numero", "assunto", "status", "responsavel", "fechadoEm"],
    ordenarPor: "fechadoEm",
    ordemDescendente: true,
    ordem: 4,
  },
  {
    chave: "todos",
    nome: "Todos",
    filtros: { condicoes: [DO_AGENTE] },
    colunas: ["numero", "assunto", "status", "responsavel", "atualizadoEm"],
    ordenarPor: "atualizadoEm",
    ordemDescendente: true,
    ordem: 5,
  },
  // D-050/D-051: atalhos da página inicial (contadores do cartão Tickets).
  {
    chave: "urgentes",
    nome: "Urgentes",
    filtros: { condicoes: [{ campo: "equipe", valores: [FILA_ATUAL] }, { campo: "urgencia", valores: ["URGENTE"] }, { campo: "status", valores: [...STATUS_ABERTOS] }] },
    colunas: ["numero", "assunto", "status", "responsavel", "atualizadoEm"],
    ordenarPor: "atualizadoEm",
    ordemDescendente: true,
    ordem: 7,
    ativa: false,
  },
  {
    chave: "nao-assumidos",
    nome: "Não assumidos",
    filtros: { condicoes: [{ campo: "equipe", valores: [FILA_ATUAL] }, { campo: "responsavel", valores: [SEM_RESPONSAVEL] }, { campo: "status", valores: [...STATUS_ABERTOS] }] },
    colunas: ["numero", "assunto", "status", "responsavel", "criadoEm"],
    ordenarPor: "criadoEm",
    ordemDescendente: false,
    ordem: 8,
    ativa: false,
  },
  // D-054, D-070: os meus tickets abertos com retorno marcado; o mais próximo (ou atrasado) primeiro.
  {
    chave: "agendamentos",
    nome: "Agendamentos",
    filtros: { condicoes: [DO_AGENTE, { campo: "agendado", valor: true }, { campo: "status", valores: [...STATUS_ABERTOS] }] },
    colunas: ["numero", "assunto", "status", "responsavel", "agendadoPara"],
    ordenarPor: "agendadoPara",
    ordemDescendente: false,
    ordem: 9,
  },
];
