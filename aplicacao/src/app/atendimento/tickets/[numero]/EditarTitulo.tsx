"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { Icone } from "@/componentes/Icones";
import type { EstadoFormulario } from "@/componentes/formulario";

type Acao = (estado: EstadoFormulario, dados: FormData) => Promise<EstadoFormulario>;

/**
 * Título do ticket com o lápis de edição ao lado (D-126): o assunto saiu da coluna de dados e é editado aqui. Enter salva,
 * Esc cancela. Envia só o assunto (e a versão) para a mesma ação dos dados; o servidor valida o tamanho e registra o evento.
 * Sem `acao` (sem permissão ou ticket fechado), só mostra o título.
 */
export function EditarTitulo({ assunto, urgente, versao, acao }: { assunto: string; urgente: boolean; versao: number; acao?: Acao }) {
  const [editando, setEditando] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  const [estado, enviar, pendente] = useActionState<EstadoFormulario, FormData>(async (anterior, dados) => {
    const r = await acao!(anterior, dados);
    if (r.ok) setEditando(false);
    return r;
  }, {});

  useEffect(() => {
    if (editando) campo.current?.select();
  }, [editando]);

  const cor = urgente ? "text-erro" : "";
  if (!editando) {
    return (
      <div className="flex min-w-0 items-center gap-1.5">
        <h1 className={`min-w-0 text-lg font-semibold leading-snug ${cor}`}>{assunto}</h1>
        {acao && (
          <button
            type="button"
            onClick={() => setEditando(true)}
            title="Editar o título"
            className="inline-flex size-7 shrink-0 items-center justify-center rounded-campo text-texto-secundario hover:bg-hover-linha hover:text-texto"
          >
            <Icone nome="lapis" className="h-4 w-4" />
            <span className="sr-only">Editar o título</span>
          </button>
        )}
      </div>
    );
  }

  const erro = estado.erros?.assunto ?? estado.erro;
  return (
    <form action={enviar} className="flex min-w-0 flex-wrap items-center gap-2">
      <h1 className="sr-only">{assunto}</h1>
      <input type="hidden" name="versao" value={versao} />
      <input
        ref={campo}
        name="assunto"
        aria-label="Título do ticket"
        defaultValue={assunto}
        minLength={10}
        maxLength={150}
        required
        disabled={pendente}
        onKeyDown={(e) => {
          if (e.key === "Escape") setEditando(false);
        }}
        className="min-w-0 flex-1 basis-80 rounded-campo border border-borda-forte bg-superficie px-2 py-1 text-base font-semibold focus:outline-2 focus:outline-foco"
      />
      <button type="submit" disabled={pendente} className="rounded-campo bg-primaria px-3 py-1 text-sm font-semibold text-primaria-texto hover:bg-primaria-hover disabled:opacity-60">
        {pendente ? "Salvando…" : "Salvar"}
      </button>
      <button type="button" onClick={() => setEditando(false)} className="rounded-campo border border-borda px-3 py-1 text-sm font-semibold hover:bg-hover-linha">
        Cancelar
      </button>
      {erro && (
        <p role="alert" className="w-full text-xs text-erro">
          {erro}
        </p>
      )}
    </form>
  );
}
