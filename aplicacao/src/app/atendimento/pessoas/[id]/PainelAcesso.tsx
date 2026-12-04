"use client";
import { useActionState } from "react";
import { type EstadoFormulario, MensagemEstado } from "@/componentes/formulario";
import { SelecaoCampo } from "@/componentes/SelecaoFlutuante";

type Acao = (estado: EstadoFormulario, dados: FormData) => Promise<EstadoFormulario>;

const botao = "rounded-campo px-4 py-2 text-sm font-semibold disabled:opacity-60";

/** Troca de perfil: só aparecem os perfis que quem está logado pode atribuir. */
export function FormularioPerfil({ acao, perfilAtual, perfis }: { acao: Acao; perfilAtual: string; perfis: { id: string; nome: string }[] }) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  return (
    <form action={enviar} className="space-y-2">
      <div className="flex flex-wrap items-end gap-2">
        <SelecaoCampo
          rotulo="Perfil de acesso"
          name="perfilAcessoId"
          className="w-64"
          valorInicial={perfilAtual}
          opcoes={perfis.map((p) => ({ valor: p.id, rotulo: p.nome }))}
        />
        <button type="submit" disabled={pendente} className={`${botao} bg-primaria text-primaria-texto hover:bg-primaria-hover`}>
          Alterar perfil
        </button>
      </div>
      <MensagemEstado estado={estado} />
    </form>
  );
}
