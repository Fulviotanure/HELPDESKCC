"use client";
import { type ReactNode, useEffect, useRef } from "react";
import { Icone } from "@/componentes/Icones";
import { criarArmazenamento } from "@/lib/armazenamento-local";

/**
 * Área de rolagem da conversa (D-126): ações públicas e internas aparecem sempre; o histórico de alterações liga e desliga
 * pelo botão de relógio (D-132; antes um olho), ao lado do botão de expandir a conversa (a antiga barra "Visualizar" saiu). Só esconde por CSS os
 * itens já recebidos (marcados com data-tipo); a escolha fica no navegador. A área rola sozinha até a mensagem mais
 * recente e deixa folga embaixo para a pílula Responder, que flutua por cima da conversa. Com a caixa de resposta
 * aberta, a área encolhe até a faixa dos botões do topo (D-133): a caixa cresce com o texto até ali.
 */
const preferencia = criarArmazenamento("atendimento-filtro-conversa");

type Preferencia = { historico: boolean; numeros: boolean };

/** Histórico de alterações: escondido por padrão. Números das interações (D-131): à mostra por padrão. */
function lerPreferencia(bruto: string | null): Preferencia {
  try {
    const p = bruto ? (JSON.parse(bruto) as { historico?: unknown; numeros?: unknown }) : {};
    return { historico: p.historico === true, numeros: p.numeros !== false };
  } catch {
    return { historico: false, numeros: true };
  }
}

export function FiltroConversa({ marcador, total, extra, children }: { marcador: number; total: number; extra?: ReactNode; children: ReactNode }) {
  const atual = lerPreferencia(preferencia.useValor());
  const { historico, numeros } = atual;
  const gravar = (mudanca: Partial<Preferencia>) => preferencia.gravar(JSON.stringify({ ...atual, ...mudanca }));
  const rolagem = useRef<HTMLDivElement>(null);

  // Abre já no fim e volta ao fim quando chega mensagem nova (marcador = quantidade de itens).
  useEffect(() => {
    const el = rolagem.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [marcador]);

  const rotulo = historico ? "Esconder o histórico de alterações" : "Mostrar o histórico de alterações";
  const rotuloNumeros = `${total} ${total === 1 ? "interação" : "interações"} · ${numeros ? "esconder" : "mostrar"} os números`;

  return (
    <>
      {/* Barra da conversa, à esquerda do expandir: quem está vendo (D-132), total de interações (D-131) e histórico. */}
      <div className="absolute right-14 top-3 z-10 flex items-center gap-2">
        {extra}
        {/* D-131: total de interações; o clique mostra ou esconde o número de cada uma. */}
        <button
          type="button"
          onClick={() => gravar({ numeros: !numeros })}
          aria-pressed={numeros}
          title={rotuloNumeros}
          className="inline-flex h-9 items-center rounded-campo border border-borda bg-superficie px-2.5 text-sm font-semibold tabular-nums text-texto-secundario hover:bg-hover-linha hover:text-texto aria-pressed:border-primaria aria-pressed:text-link"
        >
          {/* Número simples, sem "#", para não confundir com o número do ticket. */}
          {total}
          <span className="sr-only">{rotuloNumeros}</span>
        </button>
        {/* D-132: o histórico de alterações usa o ícone de relógio com seta; o olho passou a ser de quem está vendo. */}
        <button
          type="button"
          onClick={() => gravar({ historico: !historico })}
          aria-pressed={historico}
          title={rotulo}
          className="inline-flex size-9 items-center justify-center rounded-campo border border-borda bg-superficie text-texto-secundario hover:bg-hover-linha hover:text-texto aria-pressed:border-primaria aria-pressed:bg-selecao aria-pressed:text-link"
        >
          <Icone nome="historico" className="h-5 w-5" />
          <span className="sr-only">{rotulo}</span>
        </button>
      </div>
      <div
        ref={rolagem}
        className={`relative min-h-16 flex-1 overflow-y-auto bg-fundo px-6 pb-24 pt-14 [&:has(~section)]:pb-4 ${historico ? "" : "[&_[data-tipo=evento]]:hidden"} ${numeros ? "" : "[&_[data-numero]]:hidden"}`}
      >
        {children}
      </div>
    </>
  );
}
