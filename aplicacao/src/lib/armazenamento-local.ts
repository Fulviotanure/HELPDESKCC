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

/** Prefixos das chaves do atendimento (barra, abas, rascunhos, filtros). */
const PREFIXOS = ["atendimento-", "menu-atendimento-"];
const CHAVE_DONO = "atendimento-dono";

/**
 * Apaga tudo o que o atendimento guardou neste navegador (ao sair, ou quando outra pessoa entra no mesmo navegador):
 * rascunhos de ação interna e assuntos das abas não podem ficar para a próxima pessoa (auditoria, M2).
 */
export function limparArmazenamentoDoAtendimento(): void {
  try {
    const chaves: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && PREFIXOS.some((p) => k.startsWith(p))) chaves.push(k);
    }
    for (const k of chaves) window.localStorage.removeItem(k);
  } catch {
    // navegador sem armazenamento: nada a limpar
  }
}

/** Se o que está guardado é de outra pessoa, apaga e marca a pessoa atual como dona. */
export function garantirDonoDoArmazenamento(pessoaId: string): void {
  try {
    if (window.localStorage.getItem(CHAVE_DONO) === pessoaId) return;
    limparArmazenamentoDoAtendimento();
    window.localStorage.setItem(CHAVE_DONO, pessoaId);
  } catch {
    // sem armazenamento
  }
}
