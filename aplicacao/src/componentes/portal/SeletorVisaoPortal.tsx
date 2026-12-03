"use client";
import { useTransition } from "react";
import { acaoEscolherVisaoPortal } from "@/app/portal/acoes";

/**
 * Gestor de empresa escolhe a visão do portal (D-087, D-090): Cliente admin (chamados de toda a empresa) ou Cliente (só os
 * próprios, como um cliente comum). Só aparece para quem é gestor; o servidor confere de novo e aplica a escolha em toda leitura.
 */
export function SeletorVisaoPortal({ comoSolicitante }: { comoSolicitante: boolean }) {
  const [pendente, iniciar] = useTransition();
  return (
    <>
      <label htmlFor="visao-portal" className="mb-1 block text-xs font-semibold text-texto-secundario">
        Visão
      </label>
      <select
        id="visao-portal"
        key={String(comoSolicitante)}
        defaultValue={comoSolicitante ? "solicitante" : "gestor"}
        disabled={pendente}
        onChange={(e) => {
          const valor = e.currentTarget.value === "solicitante";
          iniciar(async () => {
            await acaoEscolherVisaoPortal(valor);
          });
        }}
        className="h-10 w-full rounded-campo border border-borda-forte bg-superficie px-3 text-texto disabled:opacity-60"
      >
        <option value="solicitante">Cliente</option>
        <option value="gestor">Cliente admin</option>
      </select>
    </>
  );
}
