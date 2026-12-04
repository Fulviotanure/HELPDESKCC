/**
 * Regras puras do chamado (sem banco): ciclo de status, rótulos e validações de texto.
 * Especificação: documentacao/modulos/02_chamados_e_painel.md, seções 3.2 e 4.
 */
import type { OrigemChamado, StatusChamado, UrgenciaChamado } from "@/generated/prisma/enums";
import { ErroValidacao } from "@/lib/erros";

export const ROTULO_STATUS: Record<StatusChamado, string> = {
  NOVO: "Novo",
  EM_ATENDIMENTO: "Em atendimento",
  AGUARDANDO_CLIENTE: "Aguardando cliente",
  RESOLVIDO: "Resolvido",
  FECHADO: "Fechado",
};

/**
 * Rótulos para eventos antigos da linha do tempo (imutável): antes da D-117 existia o status Cancelado, e os eventos
 * daquela época continuam dizendo isso.
 */
export const ROTULO_STATUS_HISTORICO: Record<string, string> = { ...ROTULO_STATUS, CANCELADO: "Cancelado" };

/** Rótulo mostrado ao cliente no portal (documentação central 5.2). */
export const ROTULO_STATUS_PORTAL: Record<StatusChamado, string> = {
  NOVO: "Aberto",
  EM_ATENDIMENTO: "Aberto",
  AGUARDANDO_CLIENTE: "Aguardando sua resposta",
  RESOLVIDO: "Resolvido",
  FECHADO: "Fechado",
};

/** Para eventos antigos da linha do tempo no portal (antes da D-117 existia Cancelado). */
export const ROTULO_STATUS_PORTAL_HISTORICO: Record<string, string> = { ...ROTULO_STATUS_PORTAL, CANCELADO: "Cancelado" };

export const ROTULO_URGENCIA: Record<UrgenciaChamado, string> = {
  NORMAL: "Normal",
  URGENTE: "Urgente",
};

/** Rótulos dos níveis antigos (antes da D-050), só para exibir eventos antigos da linha do tempo. */
export const ROTULO_URGENCIA_HISTORICO: Record<string, string> = { ...ROTULO_URGENCIA, ALTA: "Alta", MEDIA: "Média", BAIXA: "Baixa" };

export const ROTULO_ORIGEM: Record<OrigemChamado, string> = {
  PORTAL: "Portal",
  EMAIL: "E-mail",
  WHATSAPP: "WhatsApp",
  INTERNO: "Sistema",
};

/**
 * Canal mostrado em cada mensagem da conversa (D-064): "E-mail" ou "WhatsApp" quando veio por esses canais; todo o resto
 * (portal, atendimento, sem valor) é "Sistema".
 */
export function rotuloDoCanal(origem: OrigemChamado | null | undefined): string {
  if (origem === "EMAIL" || origem === "WHATSAPP") return ROTULO_ORIGEM[origem];
  return "Sistema";
}

/** D-050: só Normal e Urgente; qualquer agente com chamados.editar marca; o cliente não escolhe (entra Normal). */
export const URGENCIAS = ["NORMAL", "URGENTE"] as const satisfies UrgenciaChamado[];
export const STATUS = ["NOVO", "EM_ATENDIMENTO", "AGUARDANDO_CLIENTE", "RESOLVIDO", "FECHADO"] as const;
/**
 * Origens aceitas por abrirChamado (D-109). A tela do agente não escolhe: sempre INTERNO ("Sistema"). EMAIL e WHATSAPP ficam
 * para a entrada automática desses canais (fase do e-mail e API oficial do WhatsApp). O portal tem caminho próprio.
 */
export const ORIGENS_DO_AGENTE = ["INTERNO", "EMAIL", "WHATSAPP"] as const satisfies OrigemChamado[];

export function statusAberto(s: StatusChamado): boolean {
  return s === "NOVO" || s === "EM_ATENDIMENTO" || s === "AGUARDANDO_CLIENTE";
}

/** Fechado só aceita nota interna. Um ticket nunca é cancelado nem apagado: é encerrado (Fechado) e fica arquivado (D-117). */
export function statusEncerrado(s: StatusChamado): boolean {
  return s === "FECHADO";
}

/**
 * Mudanças de status que o agente pode pedir diretamente (seção 4). FECHADO vem só da aprovação do cliente
 * (Etapa 3) ou da pesquisa/30 dias (Etapa 5); NOVO nunca é escolhido.
 */
const TRANSICOES_DO_AGENTE: Record<StatusChamado, readonly StatusChamado[]> = {
  NOVO: ["EM_ATENDIMENTO", "AGUARDANDO_CLIENTE", "RESOLVIDO"],
  EM_ATENDIMENTO: ["AGUARDANDO_CLIENTE", "RESOLVIDO"],
  AGUARDANDO_CLIENTE: ["EM_ATENDIMENTO", "RESOLVIDO"],
  RESOLVIDO: ["EM_ATENDIMENTO"],
  FECHADO: [],
};

export function transicaoPermitida(de: StatusChamado, para: StatusChamado): boolean {
  return TRANSICOES_DO_AGENTE[de].includes(para);
}

export function destinosPermitidos(de: StatusChamado): readonly StatusChamado[] {
  return TRANSICOES_DO_AGENTE[de];
}

/** Ação do editor de resposta pública → status de destino. */
export const ACOES_RESPOSTA = {
  RESPONDER: "EM_ATENDIMENTO",
  AGUARDAR_CLIENTE: "AGUARDANDO_CLIENTE",
  RESOLVER: "RESOLVIDO",
} as const satisfies Record<string, StatusChamado>;
export type AcaoResposta = keyof typeof ACOES_RESPOSTA;

export const LIMITES = {
  assuntoMin: 10,
  assuntoMax: 150,
  descricaoMax: 20_000,
  mensagemMax: 20_000,
  tagMax: 50,
  tagsPorChamado: 10,
  /** Solicitantes além do principal (D-058). */
  solicitantesAdicionaisPorChamado: 20,
} as const;

/** Id no formato UUID, sem folga: uma cadeia de 36 hífens não passa e não chega ao banco (auditoria da fase 3, B5). */
export const REGEX_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Assunto: espaços normalizados; null se fora de 10 a 150 caracteres. */
export function normalizarAssunto(texto: string): string | null {
  const a = texto.replace(/\s+/g, " ").trim();
  return a.length >= LIMITES.assuntoMin && a.length <= LIMITES.assuntoMax ? a : null;
}

/** Caracteres invisíveis (largura zero, BOM): sozinhos não contam como texto (auditoria da Etapa 3, B1). */
const INVISIVEIS = /[​-‍⁠﻿]/g;

/** Texto de mensagem, nota ou descrição: sem espaços nas pontas; null se vazio (ou só invisível) ou longo demais. */
export function normalizarTexto(texto: string, max: number = LIMITES.mensagemMax): string | null {
  const t = texto.replace(/\r\n/g, "\n").trim();
  if (!t.replace(INVISIVEIS, "").trim()) return null;
  return t.length <= max ? t : null;
}

/** Uma tag: espaços internos unificados, sem bordas, minúsculas. Usada ao gravar e ao filtrar (visões). */
export function normalizarTag(tag: string): string {
  return tag.replace(/\s+/g, " ").trim().toLowerCase();
}

/** Tags: minúsculas, sem repetição; recusa tag vazia, longa demais ou mais de 10. */
export function normalizarTags(tags: readonly string[]): { tags: string[] } | { erro: string } {
  const unicas = [...new Set(tags.map(normalizarTag).filter(Boolean))];
  if (unicas.length > LIMITES.tagsPorChamado) return { erro: `No máximo ${LIMITES.tagsPorChamado} tags.` };
  if (unicas.some((t) => t.length > LIMITES.tagMax)) return { erro: `Tag com no máximo ${LIMITES.tagMax} caracteres.` };
  return { tags: unicas };
}

/** Valor de campo adicional conforme o tipo; null = inválido. Data no formato AAAA-MM-DD. */
export function normalizarValorCampo(
  tipo: "TEXTO" | "NUMERO" | "DATA" | "LISTA",
  valor: string,
  opcoes: readonly string[],
): string | null {
  const v = valor.trim();
  if (!v || v.length > 1000) return null;
  switch (tipo) {
    case "TEXTO":
      return v;
    case "NUMERO":
      return /^-?\d+([.,]\d+)?$/.test(v) ? v.replace(",", ".") : null;
    case "DATA": {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
      const d = new Date(`${v}T00:00:00Z`);
      return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v) ? v : null;
    }
    case "LISTA":
      return opcoes.includes(v) ? v : null;
  }
}

/** D-049: nota até este valor é baixa e exige comentário. */
export const NOTA_BAIXA_MAX = 6;

/** Valida a avaliação (nota inteira 0–10 obrigatória; comentário obrigatório em nota baixa). */
export function validarAvaliacao(notaBruta: unknown, comentarioBruto: string | null | undefined): { nota: number; comentario: string | null } {
  const textoNota = String(notaBruta ?? "").trim();
  const nota = /^\d{1,2}$/.test(textoNota) ? Number(textoNota) : NaN;
  if (!(nota >= 0 && nota <= 10)) throw new ErroValidacao("Dê uma nota de 0 a 10 para o atendimento.");
  // Longo demais é erro (não some em silêncio): a regra vale no servidor, não só no maxLength da tela.
  if ((comentarioBruto ?? "").trim().length > LIMITES.mensagemMax) throw new ErroValidacao(`O comentário pode ter até ${LIMITES.mensagemMax} caracteres.`);
  const comentario = normalizarTexto(comentarioBruto ?? "") || null;
  if (nota <= NOTA_BAIXA_MAX && !comentario) throw new ErroValidacao("Para notas de 0 a 6, conte o que poderia ter sido melhor.");
  return { nota, comentario };
}

/**
 * Número de cada interação (D-131), na ordem em que aconteceu: a descrição do pedido é a 1; depois vêm as mensagens públicas e
 * as ações internas. Mudanças automáticas (eventos) não contam.
 */
export function numerarInteracoes(interacoes: readonly { id: string; tipo: string }[]): Map<string, number> {
  const mapa = new Map<string, number>();
  for (const i of interacoes) if (i.tipo !== "EVENTO") mapa.set(i.id, mapa.size + 2);
  return mapa;
}

/** Total de interações do ticket (D-131): a descrição do pedido mais as mensagens públicas e ações internas. */
export function totalDeInteracoes(interacoes: readonly { tipo: string }[]): number {
  return 1 + interacoes.filter((i) => i.tipo !== "EVENTO").length;
}

/** Presença no ticket (D-132): a tela avisa a cada 15 s; conta como "vendo" quem avisou nos últimos 45 s. */
export const PRESENCA_AVISO_MS = 15_000;
export const PRESENCA_VENDO_MS = 45_000;
