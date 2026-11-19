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

/** O cliente pode ver este chamado? (público, e ele é solicitante, observador ou gestor da empresa). */
export async function clientePodeVer(clienteId: string, chamadoId: string): Promise<boolean> {
  if (!UUID.test(clienteId) || !UUID.test(chamadoId)) return false;
  const [cliente, chamado] = await Promise.all([
    banco.pessoa.findFirst({
      where: { id: clienteId, tipo: "CLIENTE", situacaoAcesso: "ATIVA", excluidoEm: null },
      select: { perfilAcesso: { select: { escopoChamadosCliente: true } }, vinculos: { where: { gestor: true }, select: { organizacaoId: true } } },
    }),
    banco.chamado.findUnique({
      where: { id: chamadoId },
      select: { interno: true, solicitanteId: true, organizacaoId: true, observadores: { where: { pessoaId: clienteId }, select: { pessoaId: true } } },
    }),
  ]);
  if (!cliente || !chamado || chamado.interno) return false;
  if (chamado.solicitanteId === clienteId || chamado.observadores.length > 0) return true;
  return (
    cliente.perfilAcesso?.escopoChamadosCliente === "ORGANIZACAO" &&
    chamado.organizacaoId !== null &&
    cliente.vinculos.some((v) => v.organizacaoId === chamado.organizacaoId)
  );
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
