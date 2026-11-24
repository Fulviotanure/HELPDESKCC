"use client";
import { createContext, type MouseEvent, type ReactNode, useContext, useState } from "react";
import { Icone } from "@/componentes/Icones";
import { criarArmazenamento } from "@/lib/armazenamento-local";

/**
 * Estrutura do atendimento (D-051, especificação 04, seção 4.1): barra lateral recolhível (ícones ↔ ícones e nomes)
 * e, no celular, gaveta aberta pelo botão de menu. A escolha fica no navegador; o padrão é expandida.
 */
const preferencia = criarArmazenamento("atendimento-barra-recolhida");

interface ContextoEstrutura {
  /** Barra só com ícones (nunca na gaveta do celular). */
  recolhida: boolean;
  expandir(): void;
  abrirGaveta(): void;
}

const Contexto = createContext<ContextoEstrutura>({ recolhida: false, expandir: () => {}, abrirGaveta: () => {} });

export const useEstrutura = () => useContext(Contexto);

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
      <div className="flex h-dvh overflow-hidden">
        {gaveta && <div className="fixed inset-0 z-30 bg-texto/40 md:hidden" aria-hidden="true" onClick={() => setGaveta(false)} />}
        <aside
          onClick={aoClicarNaBarra}
          aria-label="Barra lateral"
          className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col overflow-y-auto bg-superficie-marca text-primaria-texto transition-[transform,width] duration-200 md:static md:translate-x-0 ${
            gaveta ? "translate-x-0" : "-translate-x-full"
          } ${recolhida ? "p-2 md:w-16" : "p-3 md:w-60"}`}
        >
          {gaveta && (
            <button
              type="button"
              onClick={() => setGaveta(false)}
              className="mb-2 self-end rounded-campo p-1 hover:bg-primaria-hover md:hidden"
              aria-label="Fechar menu"
            >
              <Icone nome="fechar" />
            </button>
          )}
          {barra}
          <button
            type="button"
            onClick={() => preferencia.gravar(recolhida ? "0" : "1")}
            aria-label={recolhida ? "Expandir barra lateral" : "Recolher barra lateral"}
            title={recolhida ? "Expandir" : "Recolher"}
            className={`mt-3 hidden items-center gap-2 rounded-campo px-3 py-2 text-xs font-semibold opacity-80 hover:bg-primaria-hover hover:opacity-100 md:flex ${
              recolhida ? "justify-center px-0" : ""
            }`}
          >
            <Icone nome={recolhida ? "expandir" : "recolher"} className="h-4 w-4" />
            {!recolhida && "Recolher"}
          </button>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">{children}</div>
      </div>
    </Contexto.Provider>
  );
}

/** Mostra o conteúdo só com a barra expandida (ex.: nome e seletor de fila); `recolhida` é o substituto. */
export function ConformeBarra({ expandida, recolhida }: { expandida: ReactNode; recolhida: ReactNode }) {
  return <>{useEstrutura().recolhida ? recolhida : expandida}</>;
}
