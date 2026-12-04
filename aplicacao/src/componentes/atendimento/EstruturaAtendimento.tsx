"use client";
import { createContext, type MouseEvent, type ReactNode, useContext, useLayoutEffect, useRef, useState } from "react";
import { Icone } from "@/componentes/Icones";
import { criarArmazenamento } from "@/lib/armazenamento-local";

/**
 * Estrutura do atendimento (D-051, especificação 04, seção 4.1): barra lateral recolhível (ícones ↔ ícones e nomes)
 * e, no celular, gaveta aberta pelo botão de menu. A escolha fica no navegador; o padrão é expandida.
 * D-069: a barra lateral (só navegação) aparece em todas as páginas, menos na tela do ticket, que usa a largura toda só com
 * a faixa de abas (D-064). Quem decide é o CSS: a página do ticket põe a marca `data-sem-barra` (ver MarcaSemBarra) e a barra
 * some; assim não se lê o endereço no navegador (isso travaria a pré-renderização do layout).
 * D-103: a barra não some de uma vez: desliza para fora (margem negativa do tamanho dela, sem espremer o conteúdo) e volta
 * deslizando, em 300 ms; no fim fica invisível para o teclado não chegar nela. Com "reduzir movimento", sem animação.
 */
const preferencia = criarArmazenamento("atendimento-barra-recolhida");

// As classes group/estrutura e group-has-[[data-sem-barra]]/estrutura:* ficam escritas por extenso onde são usadas
// (aqui e em AbasAtendimento): o Tailwind só gera o CSS do que aparece inteiro no código.

interface ContextoEstrutura {
  /** Barra só com ícones (nunca na gaveta do celular). */
  recolhida: boolean;
  expandir(): void;
  abrirGaveta(): void;
}

const Contexto = createContext<ContextoEstrutura>({ recolhida: false, expandir: () => {}, abrirGaveta: () => {} });

export const useEstrutura = () => useContext(Contexto);

/**
 * Colocada na tela do ticket: esconde a barra lateral e o botão de menu do celular (só por CSS). O atributo vem já no HTML do
 * servidor (sem piscar), mas só vale enquanto a página está à vista: o Next guarda a página anterior escondida (Activity), e
 * a marca dela continuaria no DOM, deixando o Início e as outras páginas sem barra. Escondida a página, o efeito é desfeito
 * e o atributo sai; mostrada de novo, volta.
 */
export function MarcaSemBarra() {
  const marca = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = marca.current;
    el?.setAttribute("data-sem-barra", "");
    return () => el?.removeAttribute("data-sem-barra");
  }, []);
  return <span ref={marca} data-sem-barra="" hidden />;
}

export function EstruturaAtendimento({ barra, children }: { barra: ReactNode; children: ReactNode }) {
  const recolhidaSalva = preferencia.useValor() === "1";
  const [gaveta, setGaveta] = useState(false);
  const recolhida = recolhidaSalva && !gaveta;
  const contexto: ContextoEstrutura = {
    recolhida,
    expandir: () => preferencia.gravar("0"),
    abrirGaveta: () => setGaveta(true),
  };
  // Na gaveta do celular, escolher um link fecha a gaveta.
  const aoClicarNaBarra = (e: MouseEvent) => {
    if (gaveta && (e.target as HTMLElement).closest("a")) setGaveta(false);
  };

  return (
    <Contexto.Provider value={contexto}>
      <div className="group/estrutura flex h-dvh overflow-hidden text-sm">
        {gaveta && <div className="fixed inset-0 z-30 bg-texto/40 md:hidden" aria-hidden="true" onClick={() => setGaveta(false)} />}
        <aside
          onClick={aoClicarNaBarra}
          aria-label="Barra lateral"
          className={`group-has-[[data-sem-barra]]/estrutura:invisible fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col overflow-hidden border-r border-borda bg-superficie-marca py-4 text-barra-texto transition-[transform,width,margin,visibility] duration-300 ease-in-out motion-reduce:transition-none md:static md:translate-x-0 ${
            gaveta ? "translate-x-0" : "-translate-x-full"
          } ${
            recolhida
              ? "px-2.5 md:w-[76px] group-has-[[data-sem-barra]]/estrutura:md:-ml-[76px]"
              : "px-3 md:w-[248px] group-has-[[data-sem-barra]]/estrutura:md:-ml-[248px]"
          }`}
        >
          {gaveta && (
            <button
              type="button"
              onClick={() => setGaveta(false)}
              className="mb-2 self-end rounded-campo p-1 hover:bg-primaria-texto/10 md:hidden"
              aria-label="Fechar menu"
            >
              <Icone nome="fechar" />
            </button>
          )}
          {barra}
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">{children}</div>
      </div>
    </Contexto.Provider>
  );
}

/** Botão do rodapé da barra: recolhe e expande (a escolha fica no navegador). */
export function BotaoRecolher() {
  const { recolhida } = useEstrutura();
  return (
    <button
      type="button"
      onClick={() => preferencia.gravar(recolhida ? "0" : "1")}
      aria-label={recolhida ? "Expandir menu" : "Recolher menu"}
      title={recolhida ? "Expandir menu" : "Recolher menu"}
      className={`hidden min-h-11 w-full items-center gap-3 rounded-campo px-3 text-sm font-medium text-barra-texto hover:bg-primaria-texto/10 hover:text-primaria-texto md:flex ${recolhida ? "justify-center px-0" : ""}`}
    >
      <Icone nome={recolhida ? "painelExpandir" : "painelRecolher"} />
      {!recolhida && "Recolher menu"}
    </button>
  );
}

/** Mostra o conteúdo só com a barra expandida (ex.: nome e seletor de fila); `recolhida` é o substituto. */
export function ConformeBarra({ expandida, recolhida }: { expandida: ReactNode; recolhida: ReactNode }) {
  return <>{useEstrutura().recolhida ? recolhida : expandida}</>;
}
