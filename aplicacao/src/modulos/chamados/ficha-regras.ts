import type { StatusChamado } from "@/generated/prisma/enums";

/**
 * Tickets nas telas da pessoa e da empresa (D-061, D-073): filtro Todos, Abertos e Concluídos.
 * Concluído é tudo que não está aberto (resolvido, fechado e cancelado); aberto, como em `statusAberto`.
 */
export const FILTROS_TICKETS = ["todos", "abertos", "concluidos"] as const;
export type FiltroTickets = (typeof FILTROS_TICKETS)[number];

export const ROTULO_FILTRO_TICKETS: Record<FiltroTickets, string> = { todos: "Todos", abertos: "Abertos", concluidos: "Concluídos" };

export const STATUS_DO_FILTRO: Record<Exclude<FiltroTickets, "todos">, StatusChamado[]> = {
  abertos: ["NOVO", "EM_ATENDIMENTO", "AGUARDANDO_CLIENTE"],
  concluidos: ["RESOLVIDO", "FECHADO", "CANCELADO"],
};

/** Valor da URL (`?filtro=`) para o filtro; qualquer outro valor cai em Todos. */
export function lerFiltroTickets(valor: unknown): FiltroTickets {
  return FILTROS_TICKETS.find((f) => f === valor) ?? "todos";
}

/** Texto da tabela vazia, por filtro. */
export const VAZIO_DO_FILTRO: Record<FiltroTickets, string> = {
  todos: "Nenhum ticket ainda.",
  abertos: "Nenhum ticket aberto.",
  concluidos: "Nenhum ticket concluído.",
};
