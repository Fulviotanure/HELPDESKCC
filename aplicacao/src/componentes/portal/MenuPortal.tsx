"use client";
import { Suspense } from "react";
import { type GrupoNavegacao, MenuNavegacao } from "@/componentes/atendimento/MenuNavegacao";
import { RodapeBarra } from "@/componentes/atendimento/RodapeBarra";

function grupos(contador?: number, gestor?: boolean): GrupoNavegacao[] {
  const lista: GrupoNavegacao[] = [
    {
      titulo: "Chamados",
      itens: [
        { rotulo: "Início", href: "/portal", icone: "inicio", exato: true },
        { rotulo: "Meus chamados", href: "/portal/chamados", icone: "mensagem", contador, ativoEm: ["/portal/chamados/novo"] },
      ],
    },
  ];
  if (gestor) {
    lista.push({
      titulo: "Minha empresa",
      itens: [
        { rotulo: "Empresa", href: "/portal/empresa", icone: "empresa" },
        { rotulo: "Pessoas", href: "/portal/pessoas", icone: "pessoa" },
      ],
    });
  }
  return lista;
}

/**
 * Menu do portal do cliente na barra lateral (D-078): o mesmo da área de atendimento, só com Início e Meus chamados (com a
 * quantidade). Abrir chamado é o botão do Início, como no desenho; abrir um chamado novo mantém Meus chamados aceso.
 */
export function MenuPortal({ contador, gestor }: { contador?: number; gestor?: boolean }) {
  return (
    <>
      <div className="barra-rolagem -mx-3 min-h-0 flex-1 overflow-y-auto px-3">
        <Suspense fallback={null}>
          <MenuNavegacao grupos={grupos(contador, gestor)} />
        </Suspense>
      </div>
      <RodapeBarra />
    </>
  );
}
