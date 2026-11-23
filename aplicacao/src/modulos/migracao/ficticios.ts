import "server-only";
import { banco } from "@/lib/banco";

/**
 * Exclusão lógica dos dados fictícios da semente (D-046): pessoas com e-mail e empresas com domínio terminados no
 * sufixo (padrão ".exemplo"), mais os departamentos dessas empresas. Mesmo efeito de excluir pela tela: marca
 * excluidoEm, derruba sessões, invalida convites e registra no histórico. A empresa dos agentes nunca é excluída, e
 * o perfil Administradores não pode ficar sem nenhuma pessoa ativa.
 */

export interface ResultadoFicticios {
  agentes: number;
  clientes: number;
  empresas: number;
  departamentos: number;
  chamadosFicticios: number;
}

export async function excluirDadosFicticios(opcoes: { gravar: boolean; sufixo?: string }): Promise<ResultadoFicticios> {
  const sufixo = (opcoes.sufixo ?? ".exemplo").toLowerCase();
  if (!/^\.[a-z0-9.-]+$/.test(sufixo)) throw new Error("Sufixo inválido.");

  return banco.$transaction(async (tx) => {
    const pessoas = await tx.pessoa.findMany({
      where: { excluidoEm: null, email: { endsWith: sufixo, mode: "insensitive" } },
      select: { id: true, tipo: true },
    });
    const empresas = await tx.organizacao.findMany({
      where: {
        tipo: "EMPRESA",
        excluidoEm: null,
        empresaDosAgentes: false,
        dominios: { some: { dominio: { endsWith: sufixo } } },
      },
      select: { id: true },
    });
    const empresaIds = empresas.map((e) => e.id);
    const departamentos = await tx.organizacao.findMany({
      where: { tipo: "DEPARTAMENTO", excluidoEm: null, organizacaoPaiId: { in: empresaIds } },
      select: { id: true },
    });
    const chamadosFicticios = await tx.chamado.count({
      where: { solicitante: { email: { endsWith: sufixo, mode: "insensitive" } } },
    });
    const resultado: ResultadoFicticios = {
      agentes: pessoas.filter((p) => p.tipo === "AGENTE").length,
      clientes: pessoas.filter((p) => p.tipo !== "AGENTE").length,
      empresas: empresas.length,
      departamentos: departamentos.length,
      chamadosFicticios,
    };
    if (!opcoes.gravar) return resultado;

    const pessoaIds = pessoas.map((p) => p.id);
    // Proteção 5: o perfil Administradores não pode ficar sem ninguém ativo (mesma trava das telas).
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext('administradores_ativos'))::text`;
    const restantes = await tx.pessoa.count({
      where: { id: { notIn: pessoaIds }, situacaoAcesso: "ATIVA", excluidoEm: null, perfilAcesso: { sistema: true } },
    });
    if (restantes === 0) throw new Error("Administradores ficaria sem nenhuma pessoa ativa: nada foi excluído.");

    const agora = new Date();
    await tx.pessoa.updateMany({ where: { id: { in: pessoaIds } }, data: { excluidoEm: agora } });
    await tx.sessao.deleteMany({ where: { pessoaId: { in: pessoaIds } } });
    await tx.convite.updateMany({
      where: { pessoaId: { in: pessoaIds }, usadoEm: null, invalidadoEm: null },
      data: { invalidadoEm: agora },
    });
    await tx.historicoAcesso.createMany({
      data: pessoaIds.map((pessoaAlvoId) => ({
        evento: "PESSOA_BLOQUEADA" as const,
        pessoaAlvoId,
        depois: { excluida: true, origem: "exclusao_dados_ficticios" },
      })),
    });
    await tx.organizacao.updateMany({
      where: { id: { in: [...empresaIds, ...departamentos.map((d) => d.id)] } },
      data: { excluidoEm: agora },
    });
    return resultado;
  });
}
