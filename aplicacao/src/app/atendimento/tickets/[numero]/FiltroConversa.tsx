"use client";
import { type ReactNode, useEffect, useMemo, useRef } from "react";
import { criarArmazenamento } from "@/lib/armazenamento-local";

/**
 * Filtros "Visualizar" da conversa, como no Movidesk (especificação 04, seção 5.1): ações públicas, ações internas e
 * histórico de alterações. Só esconde por CSS os itens já recebidos (marcados com data-tipo); a escolha fica no
 * navegador. A área rola sozinha até a mensagem mais recente, logo acima da caixa de resposta.
 */
const preferencia = criarArmazenamento("atendimento-filtro-conversa");
const PADRAO = { publicas: true, internas: true, historico: false };
type Filtro = typeof PADRAO;

const ESCONDER: Record<keyof Filtro, string> = {
  publicas: "[&_[data-tipo=publica]]:hidden",
  internas: "[&_[data-tipo=interna]]:hidden",
  historico: "[&_[data-tipo=evento]]:hidden",
};
const ROTULOS: Record<keyof Filtro, string> = { publicas: "Ações públicas", internas: "Ações internas", historico: "Histórico de alterações" };

export function FiltroConversa({ marcador, children }: { marcador: number; children: ReactNode }) {
  const bruto = preferencia.useValor();
  const filtro = useMemo<Filtro>(() => {
    try {
      return { ...PADRAO, ...(bruto ? (JSON.parse(bruto) as Partial<Filtro>) : {}) };
    } catch {
      return PADRAO;
    }
  }, [bruto]);
  const rolagem = useRef<HTMLDivElement>(null);

  // Abre já no fim e volta ao fim quando chega mensagem nova (marcador = quantidade de itens).
  useEffect(() => {
    const el = rolagem.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [marcador]);

  const classes = (Object.keys(ESCONDER) as (keyof Filtro)[]).filter((k) => !filtro[k]).map((k) => ESCONDER[k]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <fieldset className="flex flex-wrap items-center gap-x-[18px] gap-y-1 border-b border-borda px-6 py-2 text-[13px] text-texto-secundario">
        <legend className="sr-only">Visualizar na conversa</legend>
        <span aria-hidden="true" className="font-bold">Visualizar:</span>
        {(Object.keys(ROTULOS) as (keyof Filtro)[]).map((k) => (
          <label key={k} className="flex items-center gap-1.5">
            <input
              type="checkbox"
              className="size-[18px] accent-primaria"
              checked={filtro[k]}
              onChange={() => preferencia.gravar(JSON.stringify({ ...filtro, [k]: !filtro[k] }))}
            />
            {ROTULOS[k]}
          </label>
        ))}
      </fieldset>
      <div ref={rolagem} className={`relative min-h-0 flex-1 overflow-y-auto bg-fundo px-6 pb-5 pt-5 max-lg:pb-24 ${classes.join(" ")}`}>
        {children}
      </div>
    </div>
  );
}
