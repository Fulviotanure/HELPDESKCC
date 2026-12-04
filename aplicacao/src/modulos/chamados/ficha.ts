import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { banco } from "@/lib/banco";
import { ITENS_POR_PAGINA } from "@/lib/busca";
import { type AutorDaAcao, garantirPermissao } from "@/modulos/permissoes/regras";
import { type FiltroTickets, STATUS_DO_FILTRO } from "./ficha-regras";

/**
 * Tickets da pessoa e da empresa para as telas de Configurações (D-061, D-073). Mesma regra da lista e da tela do ticket:
 * quem tem chamados.ver_todos vê qualquer ticket, de qualquer fila (D-038). Sem a permissão, nada é lido.
 * "Da pessoa" = tickets em que ela é solicitante, principal ou adicional (D-058, D-067). "Da empresa" = tickets da empresa.
 * "Do agente" (D-110) = tickets em que o agente é o responsável, para a aba Atendimentos da ficha dele.
 */

export interface ContagemDeTickets {
  todos: number;
  abertos: number;
  concluidos: number;
}

const SELECAO = {
  id: true,
  numero: true,
  assunto: true,
  status: true,
  urgencia: true,
  atualizadoEm: true,
  solicitante: { select: { id: true, nome: true } },
  organizacao: { select: { id: true, nomeFantasia: true } },
  responsavel: { select: { nome: true } },
} satisfies Prisma.ChamadoSelect;

export type TicketDaFicha = Prisma.ChamadoGetPayload<{ select: typeof SELECAO }>;

export interface PaginaDeTickets {
  contagens: ContagemDeTickets;
  /** Quantos tickets tem o filtro escolhido (base da paginação). */
  total: number;
  itens: TicketDaFicha[];
  pagina: number;
  paginas: number;
}

const daPessoa = (pessoaId: string): Prisma.ChamadoWhereInput => ({
  OR: [{ solicitanteId: pessoaId }, { solicitantesAdicionais: { some: { pessoaId } } }],
});
const daEmpresa = (organizacaoId: string): Prisma.ChamadoWhereInput => ({ organizacaoId });
const doAgente = (responsavelId: string): Prisma.ChamadoWhereInput => ({ responsavelId });

async function contar(base: Prisma.ChamadoWhereInput): Promise<ContagemDeTickets> {
  const [todos, abertos] = await Promise.all([
    banco.chamado.count({ where: base }),
    banco.chamado.count({ where: { AND: [base, { status: { in: STATUS_DO_FILTRO.abertos } }] } }),
  ]);
  // Os seis status se dividem entre abertos e concluídos (ficha-regras.test.ts confere), então a diferença é exata.
  return { todos, abertos, concluidos: todos - abertos };
}

async function pagina(base: Prisma.ChamadoWhereInput, filtro: FiltroTickets, paginaPedida: number): Promise<PaginaDeTickets> {
  const contagens = await contar(base);
  const total = contagens[filtro];
  const paginas = Math.max(1, Math.ceil(total / ITENS_POR_PAGINA));
  const atual = Math.min(Math.max(1, Math.trunc(paginaPedida) || 1), paginas);
  const where: Prisma.ChamadoWhereInput = filtro === "todos" ? base : { AND: [base, { status: { in: STATUS_DO_FILTRO[filtro] } }] };
  const itens = await banco.chamado.findMany({
    where,
    orderBy: [{ atualizadoEm: "desc" }, { numero: "desc" }],
    select: SELECAO,
    skip: (atual - 1) * ITENS_POR_PAGINA,
    take: ITENS_POR_PAGINA,
  });
  return { contagens, total, itens, pagina: atual, paginas };
}

export async function contarTicketsDaPessoa(autor: AutorDaAcao, pessoaId: string): Promise<ContagemDeTickets> {
  garantirPermissao(autor, "chamados.ver_todos");
  return contar(daPessoa(pessoaId));
}

export async function ticketsDaPessoa(autor: AutorDaAcao, pessoaId: string, opcoes: { filtro: FiltroTickets; pagina?: number }): Promise<PaginaDeTickets> {
  garantirPermissao(autor, "chamados.ver_todos");
  return pagina(daPessoa(pessoaId), opcoes.filtro, opcoes.pagina ?? 1);
}

export async function contarTicketsDoAgente(autor: AutorDaAcao, agenteId: string): Promise<ContagemDeTickets> {
  garantirPermissao(autor, "chamados.ver_todos");
  return contar(doAgente(agenteId));
}

export async function ticketsDoAgente(autor: AutorDaAcao, agenteId: string, opcoes: { filtro: FiltroTickets; pagina?: number }): Promise<PaginaDeTickets> {
  garantirPermissao(autor, "chamados.ver_todos");
  return pagina(doAgente(agenteId), opcoes.filtro, opcoes.pagina ?? 1);
}

export async function contarTicketsDaEmpresa(autor: AutorDaAcao, organizacaoId: string): Promise<ContagemDeTickets> {
  garantirPermissao(autor, "chamados.ver_todos");
  return contar(daEmpresa(organizacaoId));
}

/**
 * Quantos tickets da empresa cada pessoa tem (solicitante principal ou adicional), para a lista de pessoas da tela da empresa.
 * Quem não tem nenhum não aparece no mapa. Uma pessoa nunca é principal e adicional do mesmo ticket (validarSolicitantesAdicionais).
 */
export async function contarTicketsPorPessoaDaEmpresa(autor: AutorDaAcao, organizacaoId: string): Promise<Map<string, number>> {
  garantirPermissao(autor, "chamados.ver_todos");
  const [principais, adicionais] = await Promise.all([
    banco.chamado.groupBy({ by: ["solicitanteId"], where: { organizacaoId }, _count: { _all: true } }),
    banco.chamadoSolicitante.groupBy({ by: ["pessoaId"], where: { chamado: { organizacaoId } }, _count: { _all: true } }),
  ]);
  const mapa = new Map<string, number>();
  for (const l of principais) mapa.set(l.solicitanteId, (mapa.get(l.solicitanteId) ?? 0) + l._count._all);
  for (const l of adicionais) mapa.set(l.pessoaId, (mapa.get(l.pessoaId) ?? 0) + l._count._all);
  return mapa;
}

export async function ticketsDaEmpresa(autor: AutorDaAcao, organizacaoId: string, opcoes: { filtro: FiltroTickets; pagina?: number }): Promise<PaginaDeTickets> {
  garantirPermissao(autor, "chamados.ver_todos");
  return pagina(daEmpresa(organizacaoId), opcoes.filtro, opcoes.pagina ?? 1);
}
