"use client";
import { type ReactNode, useActionState } from "react";
import { type EstadoFormulario, MensagemEstado } from "@/componentes/formulario";

/** Formulário curto em linha (adicionar domínio, departamento, e-mail...) com mensagem de retorno. */
export function FormularioLinha({
  acao,
  children,
  rotuloBotao,
}: {
  acao: (estado: EstadoFormulario, dados: FormData) => Promise<EstadoFormulario>;
  children: ReactNode;
  rotuloBotao: string;
}) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  return (
    <form action={enviar} className="space-y-2">
      <div className="flex flex-wrap items-end gap-2">
        {children}
        <button
          type="submit"
          disabled={pendente}
          className="rounded-campo bg-primaria px-4 py-2 text-sm font-semibold text-primaria-texto hover:bg-primaria-hover disabled:opacity-60"
        >
          {rotuloBotao}
        </button>
      </div>
      <MensagemEstado estado={estado} />
    </form>
  );
}

/** Botão que dispara uma ação de servidor, com confirmação opcional. */
export function BotaoAcao({
  acao,
  rotulo,
  confirmar,
  perigo,
}: {
  acao: () => Promise<void>;
  rotulo: string;
  confirmar?: string;
  perigo?: boolean;
}) {
  return (
    <form
      action={acao}
      onSubmit={(ev) => {
        if (confirmar && !window.confirm(confirmar)) ev.preventDefault();
      }}
    >
      <button type="submit" className={`text-sm font-semibold hover:underline ${perigo ? "text-erro" : "text-link"}`}>
        {rotulo}
      </button>
    </form>
  );
}
