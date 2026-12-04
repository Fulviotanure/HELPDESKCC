/**
 * Serviços escolhíveis agrupados para a janela de escolha (D-128): o grupo é o caminho até o pai ("Grupo" ou "Grupo › Sub"),
 * e cada serviço leva nome, caminho e orientação. Serviço na raiz (sem pai) fica em `soltos`. A ordem é a do catálogo.
 */
export type ServicoEscolhivel = { id: string; caminho: string; orientacao: string | null };
export type ItemServico = { id: string; nome: string; caminho: string; orientacao: string | null };
export type GrupoServicos = { nome: string; orientacao: string | null; itens: ItemServico[] };

const SEPARADOR = " › ";
const normal = (t: string) => t.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[̀-ͯ]/g, "");

export function agruparServicos(
  servicos: readonly ServicoEscolhivel[],
  orientacaoDosGrupos: Readonly<Record<string, string | null>> = {},
): { soltos: ItemServico[]; grupos: GrupoServicos[] } {
  const soltos: ItemServico[] = [];
  const grupos: GrupoServicos[] = [];
  const porNome = new Map<string, GrupoServicos>();
  for (const s of servicos) {
    const corte = s.caminho.lastIndexOf(SEPARADOR);
    const item = { id: s.id, nome: corte < 0 ? s.caminho : s.caminho.slice(corte + SEPARADOR.length), caminho: s.caminho, orientacao: s.orientacao };
    if (corte < 0) {
      soltos.push(item);
      continue;
    }
    const nome = s.caminho.slice(0, corte);
    let g = porNome.get(nome);
    if (!g) {
      g = { nome, orientacao: orientacaoDosGrupos[nome] ?? null, itens: [] };
      porNome.set(nome, g);
      grupos.push(g);
    }
    g.itens.push(item);
  }
  return { soltos, grupos };
}

/**
 * Busca sem acento nem caixa: o serviço aparece se o nome, a orientação ou o grupo têm o termo; grupo que tem o termo no
 * nome mostra todos os serviços dele. Grupos sem nada achado somem.
 */
export function filtrarServicos(arvore: { soltos: ItemServico[]; grupos: GrupoServicos[] }, termo: string) {
  const t = normal(termo.trim());
  if (!t) return arvore;
  const acha = (texto: string | null) => !!texto && normal(texto).includes(t);
  const itemAcha = (i: ItemServico) => acha(i.nome) || acha(i.orientacao);
  return {
    soltos: arvore.soltos.filter(itemAcha),
    grupos: arvore.grupos
      .map((g) => (acha(g.nome) ? g : { ...g, itens: g.itens.filter(itemAcha) }))
      .filter((g) => g.itens.length > 0),
  };
}
