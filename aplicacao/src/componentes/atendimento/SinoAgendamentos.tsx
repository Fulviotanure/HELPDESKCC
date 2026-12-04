"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Icone } from "@/componentes/Icones";
import { formatarDataHora, tempoRelativo } from "@/lib/datas";
import { type NivelAgendamento, nivelDoAgendamento, rotuloDoAgendamento } from "@/modulos/chamados/agendamento";
import type { AvisoDeAgendamento } from "@/modulos/chamados/agendamento-leitura";

/**
 * Sino da faixa de abas (D-054, D-070): retornos agendados do agente (atrasados até amanhã). O ponto vermelho aparece quando
 * algum chegou na hora ou passou dela. A tela refaz as contas a cada 30 s e consulta o servidor a cada minuto, então o aviso
 * chega sem recarregar a página. E-mail e outros avisos vêm com a Etapa 4.
 */
const TITULO: Record<NivelAgendamento, string> = {
  agora: "Hora de retornar ao cliente",
  atrasado: "Retorno atrasado",
  hoje: "Retorno agendado para hoje",
  futuro: "Retorno agendado para amanhã",
};
const COR_ICONE: Record<NivelAgendamento, string> = {
  agora: "bg-st-cliente-bg text-st-cliente-fg",
  atrasado: "bg-urgente-fundo text-erro",
  hoje: "bg-st-atendimento-bg text-st-atendimento-fg",
  futuro: "bg-st-atendimento-bg text-st-atendimento-fg",
};

export function SinoAgendamentos({ inicial, hrefFila }: { inicial: AvisoDeAgendamento[]; hrefFila: string | null }) {
  const [itens, setItens] = useState(inicial);
  const [agora, setAgora] = useState(() => new Date());

  useEffect(() => {
    const relogio = setInterval(() => setAgora(new Date()), 30_000);
    const consulta = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const resposta = await fetch("/atendimento/agendamentos/avisos", { cache: "no-store" });
        if (resposta.ok) setItens(((await resposta.json()) as { itens: AvisoDeAgendamento[] }).itens);
      } catch {
        // sem rede agora: tenta de novo no próximo minuto
      }
    }, 60_000);
    return () => {
      clearInterval(relogio);
      clearInterval(consulta);
    };
  }, []);

  const avisos = itens.map((a) => ({ ...a, data: new Date(a.quando), nivel: nivelDoAgendamento(new Date(a.quando), agora) }));
  const pedindo = avisos.filter((a) => a.nivel === "agora" || a.nivel === "atrasado").length;
  const rotulo = pedindo ? `Avisos de retorno, ${pedindo} para agora` : avisos.length ? `Avisos de retorno, ${avisos.length} agendado(s)` : "Avisos de retorno, nenhum";

  return (
    <details className="group relative">
      <summary
        aria-label={rotulo}
        title="Retornos agendados"
        className="relative inline-flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-campo text-texto-secundario hover:bg-hover-linha hover:text-texto"
      >
        <Icone nome="aviso" />
        {pedindo > 0 && <span aria-hidden="true" className="absolute right-2.5 top-2 size-[9px] rounded-full border-2 border-superficie bg-erro" />}
      </summary>
      <div data-painel-menu="" className="absolute right-0 top-12 z-50 w-[380px] max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-cartao border border-borda bg-superficie-elevada shadow-lg">
        <p className="border-b border-borda px-4 py-2.5 font-bold">Retornos agendados</p>
        {avisos.length === 0 ? (
          <p className="px-4 py-5 text-texto-secundario">Nenhum retorno marcado para hoje ou amanhã, nem atrasado.</p>
        ) : (
          <ul>
            {avisos.map((a) => (
              <li key={a.numero} className="border-b border-borda last:border-b-0">
                <Link href={`/atendimento/tickets/${a.numero}`} className="flex items-start gap-3 px-4 py-3 hover:bg-hover-linha">
                  <span aria-hidden="true" className={`flex size-9 shrink-0 items-center justify-center rounded-full ${COR_ICONE[a.nivel]}`}>
                    <Icone nome="agenda" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong className="block">{TITULO[a.nivel]}</strong>
                    <span className="block truncate text-[13px] text-texto-secundario">
                      #{a.numero} · {a.empresa ?? "Sem empresa"} · {rotuloDoAgendamento(a.data, agora)}
                    </span>
                    <span className="block truncate text-[13px] text-texto-secundario" title={a.assunto}>
                      {a.assunto}
                    </span>
                  </span>
                  <span className="shrink-0 whitespace-nowrap text-xs text-texto-secundario" title={formatarDataHora(a.data)}>
                    {a.nivel === "atrasado" ? tempoRelativo(a.data, agora) : a.nivel === "agora" ? "agora" : "lembrete"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {hrefFila && (
          <div className="bg-fundo px-4 py-2.5">
            <Link
              href={hrefFila}
              className="inline-flex min-h-10 w-full items-center justify-center rounded-campo border border-borda-forte bg-superficie px-4 font-semibold text-texto hover:bg-hover-linha"
            >
              Ver fila Agendamentos
            </Link>
          </div>
        )}
      </div>
    </details>
  );
}
