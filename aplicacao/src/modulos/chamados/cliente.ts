import "server-only";
import { banco } from "@/lib/banco";
import { ROTULO_STATUS_PORTAL } from "./regras";
import type { StatusChamado } from "@/generated/prisma/enums";

/**
 * Única porta de leitura de um chamado para o cliente (critério 6). Lista fechada de campos (`select`), nunca
 * espalha o registro: nota interna, eventos internos, campos internos e chamados internos não saem daqui.
 * Quem pode ver qual chamado (solicitante, observador, gestor) é conferido pelo portal na Etapa 3.
 */

export interface ChamadoParaCliente {
  numero: number;
  assunto: string;
  descricao: string;
  status: string;
  servico: string | null;
  responsavel: string | null;
  justificativa: string | null;
  tags: string[];
  campos: { nome: string; valor: string }[];
  criadoEm: Date;
  atualizadoEm: Date;
}

export type ItemLinhaDoTempoCliente =
  | { tipo: "mensagem"; id: string; texto: string; autor: string; daEquipe: boolean; criadoEm: Date }
  | { tipo: "status"; id: string; rotulo: string; criadoEm: Date };

export async function chamadoParaCliente(chamadoId: string): Promise<ChamadoParaCliente | null> {
  const c = await banco.chamado.findUnique({
    where: { id: chamadoId },
    select: {
      interno: true,
      numero: true,
      assunto: true,
      descricao: true,
      status: true,
      justificativa: true,
      criadoEm: true,
      atualizadoEm: true,
      servico: { select: { nome: true } },
      responsavel: { select: { nome: true } },
      tags: { select: { tag: { select: { nome: true } } } },
      valores: { where: { campo: { visivelCliente: true } }, select: { valor: true, campo: { select: { nome: true } } } },
    },
  });
  if (!c || c.interno) return null;
  return {
    numero: c.numero,
    assunto: c.assunto,
    descricao: c.descricao,
    status: ROTULO_STATUS_PORTAL[c.status],
    servico: c.servico?.nome ?? null,
    responsavel: c.responsavel?.nome ?? null,
    justificativa: c.justificativa,
    tags: c.tags.map((t) => t.tag.nome),
    campos: c.valores.map((v) => ({ nome: v.campo.nome, valor: v.valor })),
    criadoEm: c.criadoEm,
    atualizadoEm: c.atualizadoEm,
  };
}

/** Só mensagens públicas e mudanças de status (com o rótulo do portal, sem motivo nem autor do evento). */
export async function linhaDoTempoDoCliente(chamadoId: string): Promise<ItemLinhaDoTempoCliente[] | null> {
  const c = await banco.chamado.findUnique({ where: { id: chamadoId }, select: { interno: true } });
  if (!c || c.interno) return null;
  const itens = await banco.interacao.findMany({
    where: { chamadoId, OR: [{ tipo: "MENSAGEM_PUBLICA" }, { tipo: "EVENTO", evento: "STATUS_ALTERADO" }] },
    orderBy: { criadoEm: "asc" },
    select: { id: true, tipo: true, texto: true, depois: true, criadoEm: true, autor: { select: { nome: true, tipo: true } } },
  });
  return itens.flatMap((i): ItemLinhaDoTempoCliente[] => {
    if (i.tipo === "MENSAGEM_PUBLICA") {
      return [{ tipo: "mensagem", id: i.id, texto: i.texto ?? "", autor: i.autor?.nome ?? "", daEquipe: i.autor?.tipo === "AGENTE", criadoEm: i.criadoEm }];
    }
    const status = (i.depois as { status?: StatusChamado } | null)?.status;
    return status && status in ROTULO_STATUS_PORTAL ? [{ tipo: "status", id: i.id, rotulo: ROTULO_STATUS_PORTAL[status], criadoEm: i.criadoEm }] : [];
  });
}
