import "server-only";
import { banco } from "@/lib/banco";

/**
 * Opções do seletor de responsável (D-038): agrupado por fila; cada agente que pode receber tickets aparece sob cada equipe de que é
 * membro. Todos os agentes são listados, independentemente das filas de quem encaminha.
 */
/**
 * Quem pode receber tickets (D-123): agente não excluído, ativo ou ainda sem o primeiro login (SEM_ACESSO/CONVIDADA —
 * funcionário ativo importado, que o primeiro login pelo Google ativa). Bloqueado nunca.
 */
export const AGENTE_QUE_RECEBE = {
  tipo: "AGENTE" as const,
  situacaoAcesso: { in: ["ATIVA" as const, "SEM_ACESSO" as const, "CONVIDADA" as const] },
  excluidoEm: null,
};

export interface FilaComAgentes {
  id: string;
  nome: string;
  agentes: { id: string; nome: string }[];
}

export async function opcoesDeDestino(): Promise<FilaComAgentes[]> {
  const equipes = await banco.equipe.findMany({
    where: { ativa: true },
    orderBy: { nome: "asc" },
    select: {
      id: true,
      nome: true,
      membros: {
        where: { pessoa: AGENTE_QUE_RECEBE },
        select: { pessoa: { select: { id: true, nome: true } } },
        orderBy: { pessoa: { nome: "asc" } },
      },
    },
  });
  return equipes.map((e) => ({ id: e.id, nome: e.nome, agentes: e.membros.map((m) => m.pessoa) }));
}
