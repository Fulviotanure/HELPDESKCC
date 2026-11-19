"use client";
import { useActionState } from "react";
import { type EstadoFormulario, MensagemEstado } from "@/componentes/formulario";

/** Edição de nota interna (só o autor; com comentarios.editar_de_outros, qualquer uma). O texto anterior é guardado. */
export function EditarNota({ acao, texto }: { acao: (e: EstadoFormulario, d: FormData) => Promise<EstadoFormulario>; texto: string }) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  return (
    <details className="w-full">
      <summary className="cursor-pointer text-xs font-semibold text-link">editar nota</summary>
      <form action={enviar} className="mt-2 space-y-2">
        <MensagemEstado estado={estado} />
        <textarea name="texto" rows={3} required maxLength={20000} defaultValue={texto} className="block w-full rounded-campo border border-nota-borda bg-superficie px-3 py-2 text-sm" />
        <button type="submit" disabled={pendente} className="rounded-campo border border-nota-borda px-3 py-1.5 text-xs font-semibold hover:bg-selecao disabled:opacity-60">
          Salvar edição
        </button>
      </form>
    </details>
  );
}
