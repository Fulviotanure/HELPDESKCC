import type { ReactNode } from "react";
import { Cabecalho } from "./Cabecalho";

/**
 * Tela esqueleto (D-064): a opção já existe no menu e em Configurações, mas o que ela faz será decidido e
 * implementado depois. Não grava nada.
 */
export function EmBreve({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <>
      <Cabecalho titulo={titulo} trilha={[{ rotulo: "Configurações", href: "/atendimento/configuracoes" }]} />
      <section className="max-w-2xl rounded-cartao border border-borda bg-superficie p-6">
        <p className="mb-2 inline-block rounded-full bg-st-novo-bg px-3 py-1 text-xs font-semibold text-st-novo-fg">Em breve</p>
        <div className="space-y-2 text-sm">{children}</div>
        <p className="mt-4 text-sm text-texto-secundario">Esta opção ainda não faz nada: como ela vai funcionar será definido e implementado depois.</p>
      </section>
    </>
  );
}
