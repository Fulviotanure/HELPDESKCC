import "server-only";
import type { StatusChamado } from "@/generated/prisma/enums";
import { banco } from "@/lib/banco";
import { ROTULO_STATUS_PORTAL } from "./regras";

/**
 * Única porta de leitura de um chamado para o cliente (critério 6). Lista fechada de campos (`select`), nunca
 * espalha o registro: nota interna, eventos internos, campos internos e chamados internos não saem daqui.
 * A posse é conferida aqui dentro (auditoria da Etapa 2, M2): solicitante, observador, ou gestor (perfil com escopo
 * ORGANIZACAO e vínculo de gestor) da empresa do chamado. "Não existe" e "não é seu" têm a mesma resposta (null).
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

/** Papel do cliente no chamado (especificação 03, seção 3). Só o solicitante aprova ou recusa a solução. */
export type PapelDoCliente = "SOLICITANTE" | "OBSERVADOR" | "GESTOR";

type ClienteDoBanco = Pick<typeof banco, "pessoa" | "chamado">;

/**
 * Regra única de posse do portal (D-047): cliente ativo e chamado público, e ele é solicitante, observador ou
 * gestor (perfil com escopo ORGANIZACAO **e** vínculo de gestor) da empresa do chamado. Aceita a transação de quem
 * chama, para a conferência valer dentro dela. null = não vê (inclusive "não existe").
 */
export async function papelDoCliente(clienteId: string, chamadoId: string, db: ClienteDoBanco = banco): Promise<PapelDoCliente | null> {
  if (!UUID.test(clienteId) || !UUID.test(chamadoId)) return null;
  // Em sequência: dentro de uma transação, o mesmo cliente do pg não aceita consultas simultâneas.
  const cliente = await db.pessoa.findFirst({
    where: { id: clienteId, tipo: "CLIENTE", situacaoAcesso: "ATIVA", excluidoEm: null },
    select: { perfilAcesso: { select: { escopoChamadosCliente: true } }, vinculos: { where: { gestor: true }, select: { organizacaoId: true } } },
  });
  if (!cliente) return null;
  const chamado = await db.chamado.findUnique({
    where: { id: chamadoId },
    select: { interno: true, solicitanteId: true, organizacaoId: true, observadores: { where: { pessoaId: clienteId }, select: { pessoaId: true } } },
  });
  if (!chamado || chamado.interno) return null;
  if (chamado.solicitanteId === clienteId) return "SOLICITANTE";
  if (chamado.observadores.length > 0) return "OBSERVADOR";
  const gestor =
    cliente.perfilAcesso?.escopoChamadosCliente === "ORGANIZACAO" &&
    chamado.organizacaoId !== null &&
    cliente.vinculos.some((v) => v.organizacaoId === chamado.organizacaoId);
  return gestor ? "GESTOR" : null;
}

/** O cliente pode ver este chamado? */
export async function clientePodeVer(clienteId: string, chamadoId: string): Promise<boolean> {
  return (await papelDoCliente(clienteId, chamadoId)) !== null;
}

/**
 * Número digitado na rota do portal → id do chamado, só se o cliente puder vê-lo. Número inválido, inexistente,
 * interno ou alheio dão o mesmo null.
 */
export async function chamadoDoClientePorNumero(clienteId: string, numeroBruto: string): Promise<string | null> {
  if (!/^\d{1,9}$/.test(numeroBruto)) return null;
  const chamado = await banco.chamado.findUnique({ where: { numero: Number(numeroBruto) }, select: { id: true } });
  if (!chamado) return null;
  return (await clientePodeVer(clienteId, chamado.id)) ? chamado.id : null;
}

export async function chamadoParaCliente(clienteId: string, chamadoId: string): Promise<ChamadoParaCliente | null> {
  if (!(await clientePodeVer(clienteId, chamadoId))) return null;
  const c = await banco.chamado.findUnique({
    where: { id: chamadoId },
    select: {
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
  if (!c) return null;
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
export async function linhaDoTempoDoCliente(clienteId: string, chamadoId: string): Promise<ItemLinhaDoTempoCliente[] | null> {
  if (!(await clientePodeVer(clienteId, chamadoId))) return null;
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
