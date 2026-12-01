"use client";
import { useSyncExternalStore } from "react";

/**
 * Aparência na página Perfil (D-069): claro, escuro ou automático (o do sistema operacional). A escolha fica neste
 * navegador e vale para a faixa de abas também (o botão lua/sol da faixa usa a mesma chave).
 */
const CHAVE = "tema-escolhido";
type Escolha = "automatico" | "claro" | "escuro";
const ouvintes = new Set<() => void>();

function assinar(aviso: () => void) {
  ouvintes.add(aviso);
  window.addEventListener("storage", aviso);
  return () => {
    ouvintes.delete(aviso);
    window.removeEventListener("storage", aviso);
  };
}

function lerEscolha(): Escolha {
  try {
    const v = window.localStorage.getItem(CHAVE);
    if (v === "claro" || v === "escuro") return v;
  } catch {
    // sem armazenamento: automático
  }
  return "automatico";
}

const OPCOES: { valor: Escolha; rotulo: string; dica: string }[] = [
  { valor: "automatico", rotulo: "Automático", dica: "Segue o tema do seu computador" },
  { valor: "claro", rotulo: "Claro", dica: "Fundo claro" },
  { valor: "escuro", rotulo: "Escuro", dica: "Fundo escuro" },
];

/** Guarda a escolha neste navegador e aplica na hora (o mesmo data-tema que o CSS e o script do layout raiz usam). */
function aplicarEscolha(valor: Escolha) {
  try {
    if (valor === "automatico") window.localStorage.removeItem(CHAVE);
    else window.localStorage.setItem(CHAVE, valor);
  } catch {
    // vale só nesta página
  }
  const raiz = document.documentElement;
  if (valor === "automatico") raiz.removeAttribute("data-tema");
  else raiz.setAttribute("data-tema", valor);
  for (const aviso of ouvintes) aviso();
}

export function EscolherTema() {
  const atual = useSyncExternalStore(assinar, lerEscolha, (): Escolha => "automatico");
  const escolher = aplicarEscolha;
  return (
    <fieldset>
      <legend className="sr-only">Tema da tela</legend>
      <div className="grid gap-2 sm:grid-cols-3">
        {OPCOES.map((o) => (
          <label
            key={o.valor}
            className="flex cursor-pointer flex-col gap-0.5 rounded-campo border border-borda-forte bg-superficie px-3 py-2.5 hover:bg-hover-linha has-checked:border-primaria has-checked:bg-selecao has-focus-visible:outline-2 has-focus-visible:outline-foco"
          >
            <span className="flex items-center gap-2 font-semibold">
              <input type="radio" name="tema" className="accent-primaria" checked={atual === o.valor} onChange={() => escolher(o.valor)} />
              {o.rotulo}
            </span>
            <span className="pl-6 text-xs text-texto-secundario">{o.dica}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
