/**
 * Padrão do DB da empresa (D-082): "cont_" + a primeira palavra do nome fantasia, minúscula, sem acento e só com letras e
 * números ("Alfa Contabilidade Ltda" → "cont_alfa"). Regra pura, sem banco.
 */

export const PREFIXO_BANCO = "cont_";

function palavras(nome: string): string[] {
  return nome
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/** Nome do banco pela primeira palavra (ou pelas `quantas` primeiras, juntas por "_"). Null se o nome não tem letra nem número. */
export function nomeDoBanco(nomeFantasia: string, quantas = 1): string | null {
  const p = palavras(nomeFantasia);
  if (!p.length) return null;
  return PREFIXO_BANCO + p.slice(0, Math.max(1, quantas)).join("_");
}

/**
 * Nomes para várias empresas. Quando duas dão o mesmo nome pela primeira palavra, as duas recebem mais palavras até ficarem
 * diferentes; se ainda assim empatarem (nomes iguais), ganham _2, _3... na ordem recebida. Devolve também quem precisou disso,
 * para o relatório.
 */
export function nomesDosBancos(empresas: readonly { id: string; nomeFantasia: string }[]): {
  nomes: Map<string, string | null>;
  ajustados: Set<string>;
} {
  const nomes = new Map<string, string | null>();
  const ajustados = new Set<string>();
  let pendentes = empresas.filter((e) => nomeDoBanco(e.nomeFantasia));
  for (const e of empresas) if (!nomeDoBanco(e.nomeFantasia)) nomes.set(e.id, null);

  for (let quantas = 1; pendentes.length; quantas++) {
    const porNome = new Map<string, typeof pendentes>();
    for (const e of pendentes) {
      const n = nomeDoBanco(e.nomeFantasia, quantas)!;
      porNome.set(n, [...(porNome.get(n) ?? []), e]);
    }
    const restantes: typeof pendentes = [];
    for (const [n, grupo] of porNome) {
      const esgotou = grupo.every((e) => palavras(e.nomeFantasia).length <= quantas);
      if (grupo.length === 1) nomes.set(grupo[0].id, n);
      else if (esgotou) grupo.forEach((e, i) => nomes.set(e.id, i === 0 ? n : `${n}_${i + 1}`));
      else restantes.push(...grupo);
      if (grupo.length > 1 || quantas > 1) for (const e of grupo) ajustados.add(e.id);
    }
    pendentes = restantes;
  }
  // Um nome mais longo pode ter caído igual ao de outra empresa já resolvida: desempata com sufixo.
  const usados = new Map<string, number>();
  for (const e of empresas) {
    const n = nomes.get(e.id);
    if (!n) continue;
    const vezes = usados.get(n) ?? 0;
    usados.set(n, vezes + 1);
    if (vezes > 0) {
      nomes.set(e.id, `${n}_${vezes + 1}`);
      ajustados.add(e.id);
    }
  }
  return { nomes, ajustados };
}
