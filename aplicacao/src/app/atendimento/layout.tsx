import { Suspense } from "react";
import { AbasAtendimento } from "@/componentes/atendimento/AbasAtendimento";
import { AvisosDeAgendamento } from "@/componentes/atendimento/AvisosDeAgendamento";
import { LogoBarra, MenuAtendimento } from "@/componentes/atendimento/BarraLateral";
import { EstruturaAtendimento } from "@/componentes/atendimento/EstruturaAtendimento";
import { MenuPessoa } from "@/componentes/atendimento/MenuPessoa";
import { TransicaoDePagina } from "@/componentes/TransicaoDePagina";

/**
 * Estrutura da área de atendimento (D-051, D-064, D-069): barra lateral recolhível (só navegação) em todas as páginas, menos
 * na tela do ticket (a página põe a marca data-sem-barra e o CSS a esconde), faixa de abas no topo com a pessoa no canto direito
 * e o conteúdo com rolagem própria. O layout não protege nada sozinho (cada página chama exigirArea/exigirPermissao); o menu só
 * esconde o que a pessoa não pode usar.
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
        <AbasAtendimento
          direita={
            <>
              <Suspense fallback={null}>
                <AvisosDeAgendamento />
              </Suspense>
              <Suspense fallback={null}>
                <MenuPessoa />
              </Suspense>
            </>
          }
        />
      </Suspense>
      {/* Na tela do ticket o conteúdo fica quase encostado nas abas e vai até o fim da tela (D-126). */}
      <div
        id="area-conteudo"
        className="relative min-h-0 flex-1 overflow-y-auto bg-fundo p-4 md:px-6 md:py-5 group-has-[[data-sem-barra]]/estrutura:pb-3 group-has-[[data-sem-barra]]/estrutura:pt-2"
      >
        <TransicaoDePagina>{children}</TransicaoDePagina>
      </div>
    </EstruturaAtendimento>
  );
}
