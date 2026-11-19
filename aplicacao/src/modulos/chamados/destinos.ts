import "server-only";
import { banco } from "@/lib/banco";

/**
 * Opções do seletor de responsável (D-038): agrupado por fila; cada agente ativo aparece sob cada equipe de que é
 * membro. Todos os agentes são listados, independentemente das filas de quem encaminha.
 */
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
        where: { pessoa: { tipo: "AGENTE", situacaoAcesso: "ATIVA", excluidoEm: null } },
        select: { pessoa: { select: { id: true, nome: true } } },
        orderBy: { pessoa: { nome: "asc" } },
      },
    },
  });
  return equipes.map((e) => ({ id: e.id, nome: e.nome, agentes: e.membros.map((m) => m.pessoa) }));
}
