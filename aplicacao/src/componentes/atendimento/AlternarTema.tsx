"use client";
import { useSyncExternalStore } from "react";
import { Icone } from "@/componentes/Icones";

/**
 * Botão claro/escuro da faixa de abas (D-068). Sem escolha guardada, vale o tema do sistema operacional; ao clicar, a
 * pessoa passa a ter o tema oposto ao que vê, guardado neste navegador. O `data-tema` do <html> é o mesmo que o CSS já
 * entende (globals.css); o pequeno script do layout raiz o aplica antes da tela aparecer, para não piscar.
 */
const CHAVE = "tema-escolhido";
type Tema = "claro" | "escuro";
const ouvintes = new Set<() => void>();

function assinar(aviso: () => void) {
  ouvintes.add(aviso);
  const sistema = window.matchMedia("(prefers-color-scheme: dark)");
  sistema.addEventListener("change", aviso);
  window.addEventListener("storage", aviso);
  return () => {
    ouvintes.delete(aviso);
    sistema.removeEventListener("change", aviso);
    window.removeEventListener("storage", aviso);
  };
}

function temaAtual(): Tema {
  try {
    const salvo = window.localStorage.getItem(CHAVE);
    if (salvo === "claro" || salvo === "escuro") return salvo;
  } catch {
    // sem armazenamento: segue o sistema
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "escuro" : "claro";
}

export function AlternarTema() {
  const tema = useSyncExternalStore(assinar, temaAtual, (): Tema => "claro");
  const alternar = () => {
    const novo: Tema = tema === "escuro" ? "claro" : "escuro";
    document.documentElement.dataset.tema = novo;
    try {
      window.localStorage.setItem(CHAVE, novo);
    } catch {
      // vale só nesta página
    }
    for (const aviso of ouvintes) aviso();
  };
  const rotulo = tema === "escuro" ? "Mudar para o tema claro" : "Mudar para o tema escuro";
  return (
    <button
      type="button"
      onClick={alternar}
      aria-label={rotulo}
      title={rotulo}
      className="inline-flex h-10 w-10 items-center justify-center rounded-campo text-texto-secundario hover:bg-hover-linha hover:text-texto"
    >
      <Icone nome={tema === "escuro" ? "sol" : "lua"} />
    </button>
  );
}
