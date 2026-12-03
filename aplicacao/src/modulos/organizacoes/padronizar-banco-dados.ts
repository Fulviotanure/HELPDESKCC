import "server-only";
import { banco } from "@/lib/banco";
import { nomesDosBancos } from "./banco-dados";

/**
 * Padroniza o DB (`organizacao.bancoDados`) de todas as empresas no formato cont_ + primeira palavra (D-082). O DB 2 não muda,
 * nem a empresa dos agentes (o Conciliador não é cliente). Sem `gravar`, só calcula. As linhas devolvidas (com o valor antigo)
 * vão para o relatório, que fica fora do projeto porque tem dados reais (D-006).
 */
export interface LinhaPadronizacao {
  id: string;
  nomeFantasia: string;
  antes: string | null;
  depois: string | null;
  ajustado: boolean;
}

export async function padronizarBancoDados({ gravar }: { gravar: boolean }): Promise<LinhaPadronizacao[]> {
  const empresas = await banco.organizacao.findMany({
    where: { tipo: "EMPRESA", excluidoEm: null, empresaDosAgentes: false },
    orderBy: [{ criadoEm: "asc" }, { id: "asc" }],
    select: { id: true, nomeFantasia: true, bancoDados: true },
  });
  const { nomes, ajustados } = nomesDosBancos(empresas);
  const linhas = empresas.map((e) => ({
    id: e.id,
    nomeFantasia: e.nomeFantasia,
    antes: e.bancoDados,
    depois: nomes.get(e.id) ?? null,
    ajustado: ajustados.has(e.id),
  }));
  if (gravar) {
    const mudam = linhas.filter((l) => l.depois && l.depois !== l.antes);
    await banco.$transaction(mudam.map((l) => banco.organizacao.update({ where: { id: l.id }, data: { bancoDados: l.depois } })));
  }
  return linhas;
}
