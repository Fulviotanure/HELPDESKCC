"use client";
import { useActionState } from "react";
import { type EstadoFormulario, MensagemEstado } from "@/componentes/formulario";

const botao = "rounded-campo px-4 py-2 text-sm font-semibold disabled:opacity-60";

/** Botão de ação com retorno (convite, bloquear, desbloquear). */
export function BotaoComRetorno({
  acao,
  rotulo,
  confirmar,
  perigo,
}: {
  acao: (estado: EstadoFormulario) => Promise<EstadoFormulario>;
  rotulo: string;
  confirmar?: string;
  perigo?: boolean;
}) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  return (
    <form
      action={enviar}
      onSubmit={(ev) => {
        if (confirmar && !window.confirm(confirmar)) ev.preventDefault();
      }}
      className="space-y-2"
    >
      <button
        type="submit"
        disabled={pendente}
        className={`${botao} border ${perigo ? "border-erro text-erro" : "border-borda text-texto"} bg-superficie hover:bg-selecao`}
      >
        {rotulo}
      </button>
      <MensagemEstado estado={estado} />
    </form>
  );
}
