"use client";
import { useEffect, useState } from "react";
import { formatarMinutos, minutosEntre, prazoPrimeiraResposta } from "@/modulos/inicio/metricas-regras";

/**
 * Cronômetro da primeira resposta na fila Suporte – N1 (D-080): minutos desde que o chamado ficou novo na fila, com a
 * etiqueta No prazo / Fora do prazo (meta de 7 min). Conta no navegador a partir do instante vindo do servidor.
 */
export function CronometroN1({ desde, inicial }: { desde: string; inicial: number }) {
  const [minutos, setMinutos] = useState(inicial);
  useEffect(() => {
    const id = setInterval(() => setMinutos(minutosEntre(new Date(desde), new Date())), 15_000);
    return () => clearInterval(id);
  }, [desde]);
  const fora = prazoPrimeiraResposta(minutos) === "FORA_DO_PRAZO";
  return (
    <span className="flex shrink-0 items-center gap-2 whitespace-nowrap">
      <span className="text-sm font-semibold tabular-nums">{formatarMinutos(minutos)}</span>
      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${fora ? "bg-erro text-erro-texto" : "border border-sucesso text-sucesso"}`}>
        {fora ? "Fora do prazo" : "No prazo"}
      </span>
    </span>
  );
}
