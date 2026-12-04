"use client";
import { type ReactNode, useEffect, useRef } from "react";
import { Icone } from "@/componentes/Icones";
import { criarArmazenamento } from "@/lib/armazenamento-local";

/**
 * Área de rolagem da conversa (D-126): ações públicas e internas aparecem sempre; o histórico de alterações liga e desliga
 * pelo botão de olho, ao lado do botão de expandir a conversa (a antiga barra "Visualizar" saiu). Só esconde por CSS os
 * itens já recebidos (marcados com data-tipo); a escolha fica no navegador. A área rola sozinha até a mensagem mais
 * recente e deixa folga embaixo para a pílula Responder, que flutua por cima da conversa.
 */
const preferencia = criarArmazenamento("atendimento-filtro-conversa");

function lerHistorico(bruto: string | null): boolean {
  try {
    return bruto ? (JSON.parse(bruto) as { historico?: unknown }).historico === true : false;
  } catch {
    return false;
  }
}

export function FiltroConversa({ marcador, children }: { marcador: number; children: ReactNode }) {
  const historico = lerHistorico(preferencia.useValor());
  const rolagem = useRef<HTMLDivElement>(null);

  // Abre já no fim e volta ao fim quando chega mensagem nova (marcador = quantidade de itens).
  useEffect(() => {
    const el = rolagem.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [marcador]);

  const rotulo = historico ? "Esconder o histórico de alterações" : "Mostrar o histórico de alterações";

  return (
    <>
      <button
        type="button"
        onClick={() => preferencia.gravar(JSON.stringify({ historico: !historico }))}
        aria-pressed={historico}
        title={rotulo}
        className="absolute right-14 top-3 z-10 inline-flex size-9 items-center justify-center rounded-campo border border-borda bg-superficie text-texto-secundario hover:bg-hover-linha hover:text-texto aria-pressed:border-primaria aria-pressed:text-link"
      >
        <Icone nome={historico ? "olho" : "olhoRiscado"} className="h-5 w-5" />
        <span className="sr-only">{rotulo}</span>
      </button>
      <div
        ref={rolagem}
        className={`relative min-h-0 flex-1 overflow-y-auto bg-fundo px-6 pb-24 pt-14 ${historico ? "" : "[&_[data-tipo=evento]]:hidden"}`}
      >
        {children}
      </div>
    </>
  );
}
