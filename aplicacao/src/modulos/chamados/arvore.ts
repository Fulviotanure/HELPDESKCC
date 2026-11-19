/**
 * Árvore do catálogo de serviços (sem banco). Até 3 níveis; só folha ativa vai no chamado (especificação 02, 3.1).
 */

export const PROFUNDIDADE_MAXIMA = 3;

export interface NoServico {
  id: string;
  nome: string;
  paiId: string | null;
  ordem: number;
  ativo: boolean;
}

export type NoComNivel<T extends NoServico> = T & { nivel: number; caminho: string; temFilhos: boolean };

/** Lista em ordem de árvore (pai antes dos filhos, irmãos por ordem e nome), com nível (1 a 3) e caminho. */
export function montarArvore<T extends NoServico>(servicos: readonly T[]): NoComNivel<T>[] {
  const filhos = new Map<string | null, T[]>();
  for (const s of servicos) filhos.set(s.paiId, [...(filhos.get(s.paiId) ?? []), s]);
  for (const lista of filhos.values()) lista.sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome, "pt-BR"));
  const saida: NoComNivel<T>[] = [];
  const visitar = (paiId: string | null, nivel: number, prefixo: string) => {
    for (const s of filhos.get(paiId) ?? []) {
      const caminho = prefixo ? `${prefixo} › ${s.nome}` : s.nome;
      saida.push({ ...s, nivel, caminho, temFilhos: (filhos.get(s.id) ?? []).length > 0 });
      if (nivel < 10) visitar(s.id, nivel + 1, caminho); // limite contra ciclo em dado corrompido
    }
  };
  visitar(null, 1, "");
  return saida;
}

/** Ids de todos os descendentes de um serviço. */
export function descendentes(id: string, servicos: readonly NoServico[]): Set<string> {
  const saida = new Set<string>();
  const pendentes = [id];
  while (pendentes.length) {
    const atual = pendentes.pop()!;
    for (const s of servicos) {
      if (s.paiId === atual && !saida.has(s.id)) {
        saida.add(s.id);
        pendentes.push(s.id);
      }
    }
  }
  return saida;
}

/** Nível do serviço (raiz = 1). */
export function nivelDe(id: string, servicos: readonly NoServico[]): number {
  const porId = new Map(servicos.map((s) => [s.id, s]));
  let nivel = 0;
  let atual = porId.get(id);
  while (atual && nivel <= 10) {
    nivel++;
    atual = atual.paiId ? porId.get(atual.paiId) : undefined;
  }
  return nivel;
}

/** Altura da subárvore (o próprio serviço conta 1). */
export function alturaDe(id: string, servicos: readonly NoServico[]): number {
  const filhos = servicos.filter((s) => s.paiId === id);
  return 1 + (filhos.length ? Math.max(...filhos.map((f) => alturaDe(f.id, servicos))) : 0);
}

/**
 * Motivo para não pôr `id` (null = serviço novo) debaixo de `paiId`, ou null se pode.
 * Recusa ciclo (pai = ele mesmo ou um descendente) e árvore com mais de 3 níveis.
 */
export function motivoParaNaoMover(id: string | null, paiId: string | null, servicos: readonly NoServico[]): string | null {
  if (!paiId) return id && alturaDe(id, servicos) > PROFUNDIDADE_MAXIMA ? "O catálogo tem no máximo 3 níveis." : null;
  if (!servicos.some((s) => s.id === paiId)) return "Serviço pai não encontrado.";
  if (id && (paiId === id || descendentes(id, servicos).has(paiId))) return "Um serviço não pode ficar dentro dele mesmo.";
  const altura = id ? alturaDe(id, servicos) : 1;
  if (nivelDe(paiId, servicos) + altura > PROFUNDIDADE_MAXIMA) return "O catálogo tem no máximo 3 níveis.";
  return null;
}

/** Serviços que podem ir no chamado: folha ativa com todos os ancestrais ativos. */
export function folhasEscolhiveis<T extends NoServico>(servicos: readonly T[]): NoComNivel<T>[] {
  const porId = new Map(servicos.map((s) => [s.id, s]));
  const ativoAteRaiz = (s: T | undefined): boolean => !s || (s.ativo && ativoAteRaiz(s.paiId ? porId.get(s.paiId) : undefined));
  const temFilhoAtivo = new Set(servicos.filter((s) => s.ativo && s.paiId).map((s) => s.paiId));
  return montarArvore(servicos).filter((s) => ativoAteRaiz(s) && !temFilhoAtivo.has(s.id));
}
