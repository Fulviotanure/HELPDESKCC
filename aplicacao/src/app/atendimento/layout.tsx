import { Suspense } from "react";
import { LogoBarra, MenuAtendimento } from "@/componentes/atendimento/BarraLateral";

/**
 * Estrutura da área de atendimento: barra lateral índigo + conteúdo. O layout não protege nada sozinho
 * (cada página chama exigirArea/exigirPermissao); o menu só esconde o que a pessoa não pode usar.
 */
export default function LayoutAtendimento({ children }: LayoutProps<"/atendimento">) {
  return (
    <div className="flex min-h-full flex-1 flex-col md:flex-row">
      <aside className="flex flex-col bg-superficie-marca p-4 text-primaria-texto md:w-64 md:shrink-0">
        <LogoBarra />
        <Suspense fallback={null}>
          <MenuAtendimento />
        </Suspense>
      </aside>
      <div className="min-w-0 flex-1 bg-fundo p-6 md:p-8">{children}</div>
    </div>
  );
}
