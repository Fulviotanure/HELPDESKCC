import { Suspense } from "react";
import { AbasAtendimento } from "@/componentes/atendimento/AbasAtendimento";
import { LogoBarra, MenuAtendimento } from "@/componentes/atendimento/BarraLateral";
import { EstruturaAtendimento } from "@/componentes/atendimento/EstruturaAtendimento";

/**
 * Estrutura da área de atendimento (D-051): barra lateral recolhível, abas no topo e o conteúdo em largura total,
 * com rolagem própria (a tela do ticket fixa a caixa de resposta no rodapé desta área). O layout não protege nada
 * sozinho (cada página chama exigirArea/exigirPermissao); o menu só esconde o que a pessoa não pode usar.
 */
export default function LayoutAtendimento({ children }: LayoutProps<"/atendimento">) {
  return (
    <EstruturaAtendimento
      barra={
        <>
          <LogoBarra />
          <Suspense fallback={null}>
            <MenuAtendimento />
          </Suspense>
        </>
      }
    >
      <Suspense fallback={<div className="h-11 border-b-2 border-primaria bg-superficie" />}>
        <AbasAtendimento />
      </Suspense>
      <div id="area-conteudo" className="min-h-0 flex-1 overflow-y-auto bg-fundo p-4 md:px-6 md:py-5">
        {children}
      </div>
    </EstruturaAtendimento>
  );
}
