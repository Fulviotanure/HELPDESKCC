"use client";
import { useTransition } from "react";
import { acaoEscolherFila } from "@/app/atendimento/acoes";

/**
 * Fila acompanhada, no cabeçalho da lista (D-038, D-068). Escolher já vale: o servidor confere que a fila é visível para
 * o perfil e a página recarrega com a nova fila nas visões que dependem dela.
 */
export function SeletorFilaLista({ opcoes, atual }: { opcoes: { valor: string; rotulo: string }[]; atual: string }) {
  const [pendente, iniciar] = useTransition();
  return (
    <>
      <label htmlFor="fila-atual" className="sr-only">
        Fila atual
      </label>
      <select
        id="fila-atual"
        key={atual}
        defaultValue={atual}
        disabled={pendente}
        onChange={(e) => {
          const valor = e.currentTarget.value;
          iniciar(async () => {
            await acaoEscolherFila(valor);
          });
        }}
        className="h-11 rounded-campo border border-borda-forte bg-superficie px-3 text-texto disabled:opacity-60"
      >
        {opcoes.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.rotulo}
          </option>
        ))}
      </select>
    </>
  );
}
