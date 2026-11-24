import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { StatusChamado, UrgenciaChamado } from "@/generated/prisma/enums";
import { banco } from "@/lib/banco";
import { lerNumeroChamado } from "./numero";
import { ROTULO_STATUS_PORTAL, ROTULO_URGENCIA } from "./regras";

/**
 * Única porta de leitura de um chamado para o cliente (critério 6). Lista fechada de campos (`select`), nunca
 * espalha o registro: nota interna, eventos internos, campos internos e chamados internos não saem daqui.
 * A posse é conferida aqui dentro (auditoria da Etapa 2, M2): solicitante, observador, ou gestor (perfil com escopo
 * ORGANIZACAO e vínculo de gestor) da empresa do chamado. "Não existe" e "não é seu" têm a mesma resposta (null).
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ChamadoParaCliente {
  id: string;
  numero: number;
  /** Código do status: decide o que a tela oferece (responder, aprovar). O texto exibido é `status`. */
  codigoStatus: StatusChamado;
  /** Papel de quem lê: só o solicitante aprova ou recusa a solução. */
  papel: PapelDoCliente;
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

/** Permissão que deixa um agente usar o portal como solicitante (D-048). */
export const PERMISSAO_PORTAL_AGENTE = "portal.usar_como_cliente";

/** Quem está no portal: empresas em que é gestor (vazio para cliente comum e para agente). */
export interface PessoaDoPortal {
  id: string;
  tipo: "CLIENTE" | "AGENTE";
  empresasGestor: string[];
}

/**
 * Quem pode usar o portal (D-047, D-048): cliente ativo; ou agente ativo com a permissão portal.usar_como_cliente,
 * que no portal é sempre solicitante comum (nunca gestor). null = não usa o portal.
 */
export async function pessoaDoPortal(pessoaId: string, db: Pick<typeof banco, "pessoa"> = banco): Promise<PessoaDoPortal | null> {
  if (!UUID.test(pessoaId)) return null;
  const p = await db.pessoa.findFirst({
    where: { id: pessoaId, situacaoAcesso: "ATIVA", excluidoEm: null, tipo: { in: ["CLIENTE", "AGENTE"] } },
    select: {
      tipo: true,
      perfilAcesso: { select: { escopoChamadosCliente: true, permissoes: { where: { chave: PERMISSAO_PORTAL_AGENTE }, select: { chave: true } } } },
      vinculos: { where: { gestor: true }, select: { organizacaoId: true } },
    },
  });
  if (!p) return null;
  if (p.tipo === "AGENTE") return p.perfilAcesso?.permissoes.length ? { id: pessoaId, tipo: "AGENTE", empresasGestor: [] } : null;
  const gestor = p.perfilAcesso?.escopoChamadosCliente === "ORGANIZACAO";
  return { id: pessoaId, tipo: "CLIENTE", empresasGestor: gestor ? p.vinculos.map((v) => v.organizacaoId) : [] };
}

/**
 * Regra única de posse do portal (D-047): quem usa o portal (`pessoaDoPortal`) e chamado público, e ela é
 * solicitante, observadora ou gestora da empresa do chamado. Aceita a transação de quem chama, para a conferência
 * valer dentro dela. null = não vê (inclusive "não existe").
 */
export async function papelDoCliente(clienteId: string, chamadoId: string, db: ClienteDoBanco = banco): Promise<PapelDoCliente | null> {
  if (!UUID.test(clienteId) || !UUID.test(chamadoId)) return null;
  // Em sequência: dentro de uma transação, o mesmo cliente do pg não aceita consultas simultâneas.
  const quem = await pessoaDoPortal(clienteId, db);
  if (!quem) return null;
  const chamado = await db.chamado.findUnique({
    where: { id: chamadoId },
    select: { interno: true, solicitanteId: true, organizacaoId: true, observadores: { where: { pessoaId: clienteId }, select: { pessoaId: true } } },
  });
  if (!chamado || chamado.interno) return null;
  if (chamado.solicitanteId === clienteId) return "SOLICITANTE";
  if (chamado.observadores.length > 0) return "OBSERVADOR";
  return chamado.organizacaoId !== null && quem.empresasGestor.includes(chamado.organizacaoId) ? "GESTOR" : null;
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
  const papel = await papelDoCliente(clienteId, chamadoId);
  if (!papel) return null;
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
    id: chamadoId,
    numero: c.numero,
    codigoStatus: c.status,
    papel,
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
  const [itens, chamado] = await Promise.all([
    banco.interacao.findMany({
      where: { chamadoId, OR: [{ tipo: "MENSAGEM_PUBLICA" }, { tipo: "EVENTO", evento: "STATUS_ALTERADO" }] },
      orderBy: { criadoEm: "asc" },
      select: { id: true, tipo: true, texto: true, depois: true, criadoEm: true, autorId: true, autor: { select: { nome: true, tipo: true } } },
    }),
    banco.chamado.findUniqueOrThrow({ where: { id: chamadoId }, select: { solicitanteId: true } }),
  ]);
  return itens.flatMap((i): ItemLinhaDoTempoCliente[] => {
    if (i.tipo === "MENSAGEM_PUBLICA") {
      return [{ tipo: "mensagem", id: i.id, texto: i.texto ?? "", autor: i.autor?.nome ?? "", daEquipe: i.autor?.tipo === "AGENTE" && i.autorId !== chamado.solicitanteId, criadoEm: i.criadoEm }];
    }
    const status = (i.depois as { status?: StatusChamado } | null)?.status;
    return status && status in ROTULO_STATUS_PORTAL ? [{ tipo: "status", id: i.id, rotulo: ROTULO_STATUS_PORTAL[status], criadoEm: i.criadoEm }] : [];
  });
}

// ─── Lista e Início do portal (especificação 03, seção 5) ──────────────────

/** Filtros de status do portal, pelos rótulos que o cliente vê. */
export const FILTROS_STATUS_PORTAL = {
  abertos: { rotulo: "Abertos", status: ["NOVO", "EM_ATENDIMENTO"] },
  aguardando: { rotulo: "Aguardando sua resposta", status: ["AGUARDANDO_CLIENTE"] },
  resolvidos: { rotulo: "Resolvidos", status: ["RESOLVIDO"] },
  fechados: { rotulo: "Fechados", status: ["FECHADO"] },
  cancelados: { rotulo: "Cancelados", status: ["CANCELADO"] },
} as const satisfies Record<string, { rotulo: string; status: StatusChamado[] }>;
export type FiltroStatusPortal = keyof typeof FILTROS_STATUS_PORTAL;

export const POR_PAGINA_PORTAL = 20;
const DIAS_RESOLVIDOS_RECENTES = 30;
const ITENS_POR_BLOCO_INICIO = 10;

export interface ItemListaCliente {
  numero: number;
  assunto: string;
  servico: string | null;
  urgencia: string;
  codigoUrgencia: UrgenciaChamado;
  status: string;
  codigoStatus: StatusChamado;
  solicitante: string;
  atualizadoEm: Date;
}

const SELECAO_ITEM = {
  numero: true,
  assunto: true,
  urgencia: true,
  status: true,
  atualizadoEm: true,
  servico: { select: { nome: true } },
  solicitante: { select: { nome: true } },
} satisfies Prisma.ChamadoSelect;

function paraItem(c: Prisma.ChamadoGetPayload<{ select: typeof SELECAO_ITEM }>): ItemListaCliente {
  return {
    numero: c.numero,
    assunto: c.assunto,
    servico: c.servico?.nome ?? null,
    urgencia: ROTULO_URGENCIA[c.urgencia],
    codigoUrgencia: c.urgencia,
    status: ROTULO_STATUS_PORTAL[c.status],
    codigoStatus: c.status,
    solicitante: c.solicitante.nome,
    atualizadoEm: c.atualizadoEm,
  };
}

/** Empresas em que quem usa o portal é gestor; null se não usa o portal. */
async function empresasDoGestor(clienteId: string): Promise<string[] | null> {
  return (await pessoaDoPortal(clienteId))?.empresasGestor ?? null;
}

/**
 * Filtro de banco equivalente a `papelDoCliente` para listas: "meus" = solicitante ou observador; "empresa" soma os
 * chamados das empresas em que é gestor. Nunca chamado interno.
 */
function filtroVisivel(clienteId: string, empresas: string[], escopo: "meus" | "empresa"): Prisma.ChamadoWhereInput {
  const ou: Prisma.ChamadoWhereInput[] = [{ solicitanteId: clienteId }, { observadores: { some: { pessoaId: clienteId } } }];
  if (escopo === "empresa" && empresas.length) ou.push({ organizacaoId: { in: empresas } });
  return { interno: false, OR: ou };
}

export interface FiltrosListaCliente {
  escopo?: string;
  busca?: string;
  status?: string;
  pagina?: number;
}

export interface ListaCliente {
  itens: ItemListaCliente[];
  total: number;
  pagina: number;
  paginas: number;
  ehGestor: boolean;
  escopo: "meus" | "empresa";
}

/** Lista "Meus chamados" com busca por número/assunto, filtro de status, seletor do gestor e paginação. */
export async function listarChamadosDoCliente(clienteId: string, filtros: FiltrosListaCliente = {}): Promise<ListaCliente | null> {
  const empresas = await empresasDoGestor(clienteId);
  if (empresas === null) return null;
  const ehGestor = empresas.length > 0;
  const escopo = ehGestor && filtros.escopo === "empresa" ? "empresa" : "meus";

  const condicoes: Prisma.ChamadoWhereInput[] = [filtroVisivel(clienteId, empresas, escopo)];
  const filtroStatus = FILTROS_STATUS_PORTAL[filtros.status as FiltroStatusPortal];
  if (filtroStatus && Object.hasOwn(FILTROS_STATUS_PORTAL, filtros.status!)) condicoes.push({ status: { in: [...filtroStatus.status] } });
  const busca = (filtros.busca ?? "").trim().slice(0, 150);
  if (busca) {
    const numero = lerNumeroChamado(busca);
    condicoes.push(
      numero !== null && numero <= 999_999_999
        ? { OR: [{ numero }, { assunto: { contains: busca, mode: "insensitive" } }] }
        : { assunto: { contains: busca, mode: "insensitive" } },
    );
  }
  const where: Prisma.ChamadoWhereInput = { AND: condicoes };

  const total = await banco.chamado.count({ where });
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA_PORTAL));
  const pedida = Number.isSafeInteger(filtros.pagina) && filtros.pagina! > 0 ? filtros.pagina! : 1;
  const pagina = Math.min(pedida, paginas);
  const itens = await banco.chamado.findMany({
    where,
    orderBy: [{ atualizadoEm: "desc" }, { numero: "desc" }],
    skip: (pagina - 1) * POR_PAGINA_PORTAL,
    take: POR_PAGINA_PORTAL,
    select: SELECAO_ITEM,
  });
  return { itens: itens.map(paraItem), total, pagina, paginas, ehGestor, escopo };
}

export interface InicioCliente {
  aguardando: ItemListaCliente[];
  abertos: ItemListaCliente[];
  resolvidosRecentes: ItemListaCliente[];
}

/**
 * Página Início: chamados em que a pessoa é solicitante ou observadora (a visão da empresa inteira fica na lista).
 * "Aguardando sua resposta" = Aguardando cliente + Resolvido à espera da aprovação dela (só o solicitante aprova).
 */
export async function inicioDoCliente(clienteId: string): Promise<InicioCliente | null> {
  const empresas = await empresasDoGestor(clienteId);
  if (empresas === null) return null;
  const meus = filtroVisivel(clienteId, empresas, "meus");
  const desde = new Date(Date.now() - DIAS_RESOLVIDOS_RECENTES * 24 * 60 * 60 * 1000);
  const aguardandoMinhaAprovacao: Prisma.ChamadoWhereInput = { status: "RESOLVIDO", solicitanteId: clienteId };
  const consulta = (where: Prisma.ChamadoWhereInput) =>
    banco.chamado.findMany({
      where: { AND: [meus, where] },
      orderBy: [{ atualizadoEm: "desc" }, { numero: "desc" }],
      take: ITENS_POR_BLOCO_INICIO,
      select: SELECAO_ITEM,
    });
  const aguardando = await consulta({ OR: [{ status: "AGUARDANDO_CLIENTE" }, aguardandoMinhaAprovacao] });
  const abertos = await consulta({ status: { in: ["NOVO", "EM_ATENDIMENTO"] } });
  const resolvidosRecentes = await consulta({
    status: { in: ["RESOLVIDO", "FECHADO"] },
    atualizadoEm: { gte: desde },
    NOT: aguardandoMinhaAprovacao,
  });
  return { aguardando: aguardando.map(paraItem), abertos: abertos.map(paraItem), resolvidosRecentes: resolvidosRecentes.map(paraItem) };
}
