import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { SituacaoAcesso } from "@/generated/prisma/enums";
import { banco } from "@/lib/banco";
import type { ErrosCampos } from "@/lib/validacao";
import { garantirPermissao, type AutorDaAcao } from "@/modulos/permissoes/regras";
import { LIMITES, REGEX_UUID } from "./regras";

/**
 * Quem pode ser solicitante de um chamado além do principal (D-058, D-060). Todo solicitante vê o chamado no portal,
 * responde e aprova ou recusa a solução, então a regra de quem entra é a mesma do solicitante principal e é uma só,
 * aqui: pessoa ativa no cadastro, sem bloqueio nem acesso pendente; cliente só se for da empresa do chamado; agente só em
 * chamado interno (o chamado público de cliente não pode ser lido por agente no portal, D-053).
 */

const UUID = REGEX_UUID;

/** Situações de acesso que impedem alguém de ser solicitante (as mesmas da abertura do chamado). */
export const SITUACOES_QUE_IMPEDEM: SituacaoAcesso[] = ["BLOQUEADA", "RECUSADA", "AGUARDANDO_APROVACAO", "PRIMEIRO_ACESSO"];

/**
 * Filtro de quem pode ser solicitante deste chamado. Só usa a chave `AND`: quem junta com outras condições
 * (`{ id: ..., ...filtro }`) não a sobrescreve. Sem ninguém elegível (chamado público sem empresa), o filtro é
 * explícito e não depende de como o Prisma trata um `OR` vazio.
 */
export function filtroSolicitanteElegivel(chamado: { organizacaoId: string | null; interno: boolean }): Prisma.PessoaWhereInput {
  const ou: Prisma.PessoaWhereInput[] = [];
  if (chamado.interno) ou.push({ tipo: "AGENTE" });
  if (chamado.organizacaoId) ou.push({ tipo: "CLIENTE", vinculos: { some: { organizacaoId: chamado.organizacaoId } } });
  return {
    AND: [{ excluidoEm: null, situacaoAcesso: { notIn: SITUACOES_QUE_IMPEDEM } }, ou.length ? { OR: ou } : { id: { in: [] } }],
  };
}

/**
 * Confere a lista de solicitantes adicionais da abertura do chamado: sem repetidos nem o principal, no máximo 20 e
 * todos elegíveis. Devolve os ids únicos; o erro vai em `erros.solicitantesAdicionais`.
 */
export async function validarSolicitantesAdicionais(
  ids: readonly string[],
  chamado: { principalId: string; organizacaoId: string | null; interno: boolean },
  erros: ErrosCampos,
): Promise<string[]> {
  const unicos = [...new Set(ids)].filter((id) => id !== chamado.principalId);
  if (unicos.length > LIMITES.solicitantesAdicionaisPorChamado) {
    erros.solicitantesAdicionais = `No máximo ${LIMITES.solicitantesAdicionaisPorChamado} solicitantes além do principal.`;
    return [];
  }
  if (unicos.some((id) => !UUID.test(id))) {
    erros.solicitantesAdicionais = "Solicitante inválido.";
    return [];
  }
  const validos = await banco.pessoa.count({ where: { id: { in: unicos }, ...filtroSolicitanteElegivel(chamado) } });
  if (validos !== unicos.length) {
    erros.solicitantesAdicionais = "Solicitante precisa ser cliente da empresa do ticket (agente só em ticket interno).";
  }
  return unicos;
}

export interface CandidatoASolicitante {
  id: string;
  nome: string;
  email: string | null;
}

/**
 * Pessoas que o agente pode acrescentar como solicitante deste chamado: as elegíveis que ainda não são solicitantes.
 * Só para quem vê chamados de qualquer fila (mostra nome e e-mail de pessoas da empresa).
 */
export async function candidatosASolicitante(
  autor: AutorDaAcao,
  chamado: { solicitanteId: string; organizacaoId: string | null; interno: boolean; adicionaisIds: readonly string[] },
): Promise<CandidatoASolicitante[]> {
  garantirPermissao(autor, "chamados.ver_todos");
  return banco.pessoa.findMany({
    where: { id: { notIn: [chamado.solicitanteId, ...chamado.adicionaisIds] }, ...filtroSolicitanteElegivel(chamado) },
    select: { id: true, nome: true, email: true },
    orderBy: { nome: "asc" },
    take: 200,
  });
}
