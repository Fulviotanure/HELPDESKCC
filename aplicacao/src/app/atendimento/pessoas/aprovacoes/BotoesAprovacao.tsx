"use client";
import { useActionState, useState } from "react";
import { Aviso } from "@/componentes/formulario";
import { acaoAprovarAgente, acaoAprovarCliente, acaoConferir, acaoRecusar, type EstadoAcao } from "./acoes";

const botao = "rounded-campo px-3 py-1.5 text-sm font-semibold disabled:opacity-60";
const primario = `${botao} bg-primaria text-primaria-texto hover:bg-primaria-hover`;
const secundario = `${botao} border border-borda bg-superficie text-texto hover:bg-selecao`;

function Mensagem({ estado }: { estado: EstadoAcao }) {
  if (estado.erro) return <Aviso tipo="erro">{estado.erro}</Aviso>;
  if (estado.ok) return <Aviso tipo="sucesso">{estado.ok}</Aviso>;
  return null;
}

function Recusar({ pessoaId }: { pessoaId: string }) {
  const [aberto, setAberto] = useState(false);
  const [estado, acao, pendente] = useActionState(acaoRecusar, {});
  if (!aberto) {
    return (
      <button type="button" className={secundario} onClick={() => setAberto(true)}>
        Recusar
      </button>
    );
  }
  return (
    <form action={acao} className="flex w-full flex-wrap items-center gap-2">
      <input type="hidden" name="pessoaId" value={pessoaId} />
      <input
        name="motivo"
        required
        minLength={3}
        maxLength={500}
        placeholder="Motivo da recusa"
        aria-label="Motivo da recusa"
        className="min-w-48 flex-1 rounded-campo border border-borda-forte bg-superficie px-3 py-1.5 text-sm"
      />
      <button type="submit" className={`${botao} bg-erro text-erro-texto`} disabled={pendente}>
        Confirmar recusa
      </button>
      <Mensagem estado={estado} />
    </form>
  );
}

export function AcoesAgente({
  pessoaId,
  perfilSolicitadoId,
  perfis,
}: {
  pessoaId: string;
  perfilSolicitadoId: string | null;
  perfis: { id: string; nome: string }[];
}) {
  const [estado, acao, pendente] = useActionState(acaoAprovarAgente, {});
  return (
    <div className="flex flex-wrap items-center gap-2">
      <form action={acao} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="pessoaId" value={pessoaId} />
        <select
          name="perfilId"
          defaultValue={perfilSolicitadoId ?? ""}
          required
          aria-label="Perfil de acesso"
          className="rounded-campo border border-borda-forte bg-superficie px-2 py-1.5 text-sm"
        >
          <option value="" disabled>
            Escolha o perfil
          </option>
          {perfis.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome}
            </option>
          ))}
        </select>
        <button type="submit" className={primario} disabled={pendente}>
          Aprovar
        </button>
      </form>
      <Recusar pessoaId={pessoaId} />
      <Mensagem estado={estado} />
    </div>
  );
}

export function AcoesCliente({ pessoaId, rotuloAprovar }: { pessoaId: string; rotuloAprovar: string | null }) {
  const [estado, acao, pendente] = useActionState(acaoAprovarCliente, {});
  return (
    <div className="flex flex-wrap items-center gap-2">
      {rotuloAprovar && (
        <form action={acao}>
          <input type="hidden" name="pessoaId" value={pessoaId} />
          <button type="submit" className={primario} disabled={pendente}>
            {rotuloAprovar}
          </button>
        </form>
      )}
      <Recusar pessoaId={pessoaId} />
      <Mensagem estado={estado} />
    </div>
  );
}

export function AcoesNovoContato({ pessoaId }: { pessoaId: string }) {
  const [estado, acao, pendente] = useActionState(acaoConferir, {});
  return (
    <div className="flex flex-wrap items-center gap-2">
      <form action={acao}>
        <input type="hidden" name="pessoaId" value={pessoaId} />
        <button type="submit" className={primario} disabled={pendente}>
          Conferido
        </button>
      </form>
      <Recusar pessoaId={pessoaId} />
      <Mensagem estado={estado} />
    </div>
  );
}
