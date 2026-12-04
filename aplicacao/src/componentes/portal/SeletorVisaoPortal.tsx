"use client";
import { useTransition } from "react";
import { acaoEscolherVisaoPortal } from "@/app/portal/acoes";
import { SelecaoFlutuante } from "@/componentes/SelecaoFlutuante";

/**
 * Gestor de empresa escolhe a visão do portal (D-087, D-090): Cliente admin (chamados de toda a empresa) ou Cliente (só os
 * próprios, como um cliente comum). Só aparece para quem é gestor; o servidor confere de novo e aplica a escolha em toda leitura.
 */
export function SeletorVisaoPortal({ comoSolicitante }: { comoSolicitante: boolean }) {
  const [pendente, iniciar] = useTransition();
  return (
    <>
      <p aria-hidden="true" className="mb-1 block text-xs font-semibold text-texto-secundario">
        Visão
      </p>
      <SelecaoFlutuante
        rotulo="Visão"
        ocultarRotulo
        opcoes={[
          { valor: "solicitante", rotulo: "Cliente" },
          { valor: "gestor", rotulo: "Cliente admin" },
        ]}
        valor={comoSolicitante ? "solicitante" : "gestor"}
        disabled={pendente}
        placeholder="Escolha a visão"
        aoEscolher={(v) => {
          iniciar(async () => {
            await acaoEscolherVisaoPortal(v === "solicitante");
          });
        }}
      />
    </>
  );
}
