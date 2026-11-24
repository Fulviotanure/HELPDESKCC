"use client";
import { useSyncExternalStore } from "react";

/**
 * Preferências da pessoa guardadas no navegador (menu recolhido, abas, rascunhos). Só conveniência: se o navegador
 * bloquear (janela privada, dados limpos), funciona em memória e só não lembra depois. Nunca guardar nada que precise
 * persistir de verdade ou que seja de outra pessoa.
 */
export interface Armazenamento {
  // Hook: lê e acompanha o valor (re-renderiza quando muda, inclusive vindo de outra aba do navegador).
  useValor(): string | null;
  ler(): string | null;
  gravar(valor: string | null): void;
}

export function criarArmazenamento(chave: string): Armazenamento {
  const ouvintes = new Set<() => void>();
  let emMemoria: string | null = null;

  const ler = () => {
    try {
      return window.localStorage.getItem(chave) ?? emMemoria;
    } catch {
      return emMemoria;
    }
  };
  const assinar = (aviso: () => void) => {
    const doOutroAba = (e: StorageEvent) => {
      if (e.key === chave) aviso();
    };
    ouvintes.add(aviso);
    window.addEventListener("storage", doOutroAba);
    return () => {
      ouvintes.delete(aviso);
      window.removeEventListener("storage", doOutroAba);
    };
  };
  const gravar = (valor: string | null) => {
    emMemoria = valor;
    try {
      if (valor === null) window.localStorage.removeItem(chave);
      else window.localStorage.setItem(chave, valor);
    } catch {
      // fica só em memória
    }
    for (const aviso of ouvintes) aviso();
  };

  return {
    // No servidor (e na primeira pintura) não há navegador: null, e o componente usa o padrão.
    useValor: function useValor() {
      return useSyncExternalStore(assinar, ler, () => null);
    },
    ler,
    gravar,
  };
}
