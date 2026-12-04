"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { type ReactNode, Suspense, useEffect, ViewTransition } from "react";

/**
 * Transições entre páginas (D-104, refeita pela D-105): só deslizamento lateral, como empurrar uma página pela outra.
 * A direção segue o clique: se o link clicado fica antes do item atual no mesmo grupo de navegação (visões, abas, menu
 * lateral, abas das telas de empresa e pessoa), o conteúdo novo entra pela esquerda e empurra o antigo para a direita; se fica
 * depois, o contrário. Fora de um grupo (linha da tabela, botões), entra pela direita; o Voltar do navegador entra pela
 * esquerda. A direção vai em <html data-direcao>, lida pelo CSS no fim de globals.css. "Reduzir movimento" desliga tudo.
 * D-106: trocar só um filtro da mesma página (parâmetros em FILTROS: visão, busca, ordem, página) não desliza a página: título
 * e filtros ficam parados, e só o trecho envolvido por <DeslizeLocal> (ex.: a tabela de tickets) desliza. Outros parâmetros
 * (ex.: ?tipo= de Agentes/Clientes, que são itens de menu) continuam valendo como troca de página.
 * Ler o endereço fora de <Suspense> trava a pré-renderização (Cache Components): o substituto é o mesmo conteúdo, sem
 * animação, e só vale na casca pré-renderizada.
 */
const GRUPO = "nav, [role='tablist'], aside";
const ATUAL = "[aria-current='page'], [aria-current='true'], [aria-selected='true']";
const FILTROS = ["visao", "busca", "ordenar", "desc", "pagina"];

function definirDirecao(direcao: "avanca" | "volta") {
  document.documentElement.dataset.direcao = direcao;
}

/** Direção pelo clique: compara o link clicado com o item atual do mesmo grupo de navegação. */
function direcaoDoClique(alvo: EventTarget | null): "avanca" | "volta" {
  const link = alvo instanceof Element ? alvo.closest("a[href]") : null;
  const grupo = link?.closest(GRUPO);
  const atual = grupo?.querySelector(ATUAL);
  if (!link || !atual || atual === link || atual.contains(link)) return "avanca";
  // O link clicado vem antes do atual na página (à esquerda nas linhas, acima no menu)?
  return link.compareDocumentPosition(atual) & Node.DOCUMENT_POSITION_FOLLOWING ? "volta" : "avanca";
}

export function TransicaoDePagina({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="h-full">{children}</div>}>
      <ComTransicao>{children}</ComTransicao>
    </Suspense>
  );
}

function ComTransicao({ children }: { children: ReactNode }) {
  const caminho = usePathname();
  const parametros = new URLSearchParams(useSearchParams());
  for (const f of FILTROS) parametros.delete(f);
  const busca = parametros.toString();

  useEffect(() => {
    const aoClicar = (e: PointerEvent) => definirDirecao(direcaoDoClique(e.target));
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Enter") definirDirecao(direcaoDoClique(e.target));
    };
    const aoVoltar = () => definirDirecao("volta");
    document.addEventListener("pointerdown", aoClicar, { capture: true });
    document.addEventListener("keydown", aoTeclar, { capture: true });
    window.addEventListener("popstate", aoVoltar);
    return () => {
      document.removeEventListener("pointerdown", aoClicar, { capture: true });
      document.removeEventListener("keydown", aoTeclar, { capture: true });
      window.removeEventListener("popstate", aoVoltar);
    };
  }, []);

  // Mesmo nome nos dois lados: o conteúdo que sai e o que entra formam um par, recortado na área do conteúdo. Quando só um
  // trecho de dentro muda (DeslizeLocal), a página não se mexe (update="none").
  return (
    <ViewTransition key={`${caminho}?${busca}`} name="conteudo-pagina" default="desliza" update="none">
      <div className="h-full">{children}</div>
    </ViewTransition>
  );
}

/**
 * Trecho que desliza sozinho quando `chave` muda (D-106), com a mesma direção do clique da página. Use em volta do que muda
 * com um filtro (a tabela), deixando título e filtros de fora. `nome` precisa ser único na tela.
 */
export function DeslizeLocal({ chave, nome, children }: { chave: string; nome: string; children: ReactNode }) {
  return (
    <ViewTransition key={chave} name={nome} default="desliza" update="none">
      <div>{children}</div>
    </ViewTransition>
  );
}
