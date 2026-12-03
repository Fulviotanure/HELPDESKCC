"use client";
import { useTransition } from "react";
import { acaoEscolherFila } from "@/app/atendimento/acoes";

/**
 * Fila acompanhada, no cabeçalho da lista (D-038, D-068). Escolher já vale: o servidor confere que a fila é visível para
 * o perfil e a página recarrega com a nova fila nas visões que dependem dela. Também aparece no menu da pessoa (canto superior
 * direito, D-076), por isso o `id` e a classe podem mudar: as duas cópias convivem na tela da lista.
 */
export function SeletorFilaLista({
  opcoes,
  atual,
  id = "fila-atual",
  rotuloVisivel = false,
  rotulo = "Fila atual",
  className = "h-11 rounded-campo border border-borda-forte bg-superficie px-3 text-texto disabled:opacity-60",
}: {
  opcoes: { valor: string; rotulo: string }[];
  atual: string;
  id?: string;
  rotuloVisivel?: boolean;
  rotulo?: string;
  className?: string;
}) {
  const [pendente, iniciar] = useTransition();
  return (
    <>
      <label htmlFor={id} className={rotuloVisivel ? "mb-1 block text-xs font-semibold text-texto-secundario" : "sr-only"}>
        {rotulo}
      </label>
      <select
        id={id}
        key={atual}
        defaultValue={atual}
        disabled={pendente}
        onChange={(e) => {
          const valor = e.currentTarget.value;
          iniciar(async () => {
            await acaoEscolherFila(valor);
          });
        }}
        className={className}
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
