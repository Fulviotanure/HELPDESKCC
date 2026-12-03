"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { META_PRIMEIRA_RESPOSTA_MIN } from "@/modulos/inicio/metricas-regras";

const META_SEG = META_PRIMEIRA_RESPOSTA_MIN * 60;
const ATENCAO_SEG = 5 * 60;

/** mm:ss até 1 h, h:mm:ss até 24 h e, acima disso, dias e horas (o cartão não comporta mais dígitos). */
function relogio(segundos: number): string {
  if (segundos >= 86_400) return `${Math.floor(segundos / 86_400)} d ${Math.floor((segundos % 86_400) / 3600)} h`;
  const h = Math.floor(segundos / 3600);
  const m = String(Math.floor((segundos % 3600) / 60)).padStart(2, "0");
  const s = String(segundos % 60).padStart(2, "0");
  return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
}

/**
 * Cartão do cronômetro da primeira resposta na fila Suporte – N1 (D-080, desenho Início): tempo na fila em mm:ss, barra
 * até a meta de 7 minutos (verde, laranja a partir de 5 min, vermelha fora do prazo) e a etiqueta No prazo / Fora do prazo.
 * Conta no navegador a partir do instante vindo do servidor.
 */
export function CartaoCronometroN1({
  numero,
  assunto,
  empresa,
  desde,
  inicial,
}: {
  numero: number;
  assunto: string;
  empresa: string | null;
  desde: string;
  /** Segundos na fila no momento em que o servidor montou a página. */
  inicial: number;
}) {
  const [seg, setSeg] = useState(inicial);
  useEffect(() => {
    const id = setInterval(() => setSeg(Math.max(0, Math.floor((Date.now() - new Date(desde).getTime()) / 1000))), 1000);
    return () => clearInterval(id);
  }, [desde]);
  const fora = seg > META_SEG;
  const barra = fora ? "bg-erro" : seg >= ATENCAO_SEG ? "bg-aviso" : "bg-sucesso";
  return (
    <article className={`flex min-w-0 flex-col gap-2.5 rounded-[10px] border p-3.5 ${fora ? "border-erro bg-urgente-fundo" : "border-borda bg-superficie"}`}>
      <div className="flex items-center justify-between gap-2">
        <Link href={`/atendimento/tickets/${numero}`} className="font-bold tabular-nums text-link hover:underline">
          #{numero}
        </Link>
        {empresa && <span className="min-w-0 truncate text-xs text-texto-secundario">{empresa}</span>}
      </div>
      <Link href={`/atendimento/tickets/${numero}`} className="line-clamp-2 min-h-[2.9em] font-semibold hover:text-link hover:underline">
        {assunto}
      </Link>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className={`text-[34px] font-bold leading-none tracking-[-0.02em] tabular-nums ${fora ? "text-erro" : ""}`}>
          {relogio(seg)}
        </span>
        <span className="whitespace-nowrap text-xs text-texto-secundario">na fila agora</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-borda" aria-hidden="true">
        <span className={`block h-full rounded-full ${barra}`} style={{ width: `${Math.min(100, Math.round((seg / META_SEG) * 100))}%` }} />
      </div>
      <ChipPrazo fora={fora} />
    </article>
  );
}

export function ChipPrazo({ fora, children }: { fora: boolean; children?: React.ReactNode }) {
  return (
    <span
      className={`inline-flex h-6 items-center gap-1.5 self-start rounded-full px-2.5 text-xs font-bold before:size-1.5 before:rounded-full before:bg-current ${
        fora ? "bg-erro text-erro-texto" : "bg-st-resolvido-bg text-st-resolvido-fg"
      }`}
    >
      {fora ? "Fora do prazo" : "No prazo"}
      {children}
    </span>
  );
}
