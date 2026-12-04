"use client";
import { useEffect, useRef, useState } from "react";
import { Icone } from "@/componentes/Icones";
import { PRESENCA_AVISO_MS } from "@/modulos/chamados/regras";

type PessoaVendo = { id: string; nome: string; tipo: "AGENTE" | "CLIENTE" };

/**
 * Avisa o servidor, a cada 15 s e enquanto a aba está visível, que esta pessoa está vendo o ticket (D-132). Aba escondida
 * para de avisar; ao voltar, avisa na hora. `aoReceber` recebe a resposta de cada aviso.
 */
function useAvisoDePresenca<T>(avisar: () => Promise<T>, aoReceber?: (r: T) => void) {
  const avisarRef = useRef(avisar);
  const receberRef = useRef(aoReceber);
  useEffect(() => {
    avisarRef.current = avisar;
    receberRef.current = aoReceber;
  });
  useEffect(() => {
    let ativo = true;
    const uma = () => {
      if (document.visibilityState !== "visible") return;
      avisarRef
        .current()
        .then((r) => ativo && receberRef.current?.(r))
        .catch(() => {}); // sem rede, tenta no próximo aviso
    };
    uma();
    const intervalo = setInterval(uma, PRESENCA_AVISO_MS);
    document.addEventListener("visibilitychange", uma);
    return () => {
      ativo = false;
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", uma);
    };
  }, []);
}

/** Portal (D-132): só avisa que o cliente está vendo o chamado; não mostra nada. */
export function AvisoPresencaCliente({ avisar }: { avisar: () => Promise<void> }) {
  useAvisoDePresenca(avisar);
  return null;
}

/**
 * Olho na barra da conversa (D-132): verde quando mais alguém (agente ou cliente) está vendo o ticket. O clique mostra quem
 * está vendo: "Só você" ou você e os demais.
 */
export function OlhoPresenca({ avisar, meuId }: { avisar: () => Promise<PessoaVendo[]>; meuId: string }) {
  const [vendo, setVendo] = useState<PessoaVendo[]>([]);
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  useAvisoDePresenca(avisar, setVendo);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => {
      if (caixa.current && !caixa.current.contains(e.target as Node)) setAberto(false);
    };
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("mousedown", fora);
      document.removeEventListener("keydown", tecla);
    };
  }, [aberto]);

  const outros = vendo.filter((p) => p.id !== meuId);
  const rotulo = outros.length ? `Mais ${outros.length} ${outros.length === 1 ? "pessoa está" : "pessoas estão"} vendo este ticket` : "Só você está vendo este ticket";

  return (
    <div ref={caixa} className="relative">
      <button
        type="button"
        onClick={() => setAberto((a) => !a)}
        aria-expanded={aberto}
        title={rotulo}
        className={`inline-flex h-9 items-center gap-1 rounded-campo border px-2 ${
          outros.length
            ? "border-st-resolvido-fg bg-st-resolvido-bg text-st-resolvido-fg"
            : "border-borda bg-superficie text-texto-secundario hover:bg-hover-linha hover:text-texto"
        }`}
      >
        <Icone nome="olho" className="h-5 w-5" />
        {outros.length > 0 && <span className="text-sm font-semibold tabular-nums">{outros.length}</span>}
        <span className="sr-only">{rotulo}</span>
      </button>
      {aberto && (
        <div role="status" className="absolute right-0 top-full z-40 mt-1 w-64 rounded-cartao border border-borda bg-superficie p-3 text-sm shadow-cartao">
          {outros.length === 0 ? (
            <p>Só você está vendo este ticket.</p>
          ) : (
            <>
              <p className="mb-1.5 font-semibold">Estão vendo este ticket:</p>
              <ul className="space-y-1">
                <li>Você</li>
                {outros.map((p) => (
                  <li key={p.id} className="flex justify-between gap-2">
                    <span className="min-w-0 truncate">{p.nome}</span>
                    <span className="shrink-0 text-xs text-texto-secundario">{p.tipo === "AGENTE" ? "agente" : "cliente"}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}
