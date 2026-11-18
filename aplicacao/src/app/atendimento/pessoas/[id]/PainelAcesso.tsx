"use client";
import { useActionState } from "react";
import { type EstadoFormulario, MensagemEstado } from "@/componentes/formulario";

type Acao = (estado: EstadoFormulario, dados: FormData) => Promise<EstadoFormulario>;

const botao = "rounded-campo px-4 py-2 text-sm font-semibold disabled:opacity-60";

/** Troca de perfil: só aparecem os perfis que quem está logado pode atribuir. */
export function FormularioPerfil({ acao, perfilAtual, perfis }: { acao: Acao; perfilAtual: string; perfis: { id: string; nome: string }[] }) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  return (
    <form action={enviar} className="space-y-2">
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-sm font-medium">
          Perfil de acesso
          <select
            name="perfilAcessoId"
            defaultValue={perfilAtual}
            className="mt-1 block rounded-campo border border-borda bg-superficie px-3 py-2 text-sm"
          >
            {perfis.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" disabled={pendente} className={`${botao} bg-primaria text-primaria-texto hover:bg-primaria-hover`}>
          Alterar perfil
        </button>
      </div>
      <MensagemEstado estado={estado} />
    </form>
  );
}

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
