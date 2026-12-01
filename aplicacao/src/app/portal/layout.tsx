import Link from "next/link";
import { Suspense } from "react";
import { BotaoSair } from "@/componentes/BotaoSair";
import { Logo } from "@/componentes/Logo";
import { MenuPortal, MenuPortalEstatico } from "@/componentes/portal/MenuPortal";
import { banco } from "@/lib/banco";
import { agenteNoPortal, obterPessoaLogada } from "@/modulos/acesso/sessao";

/** Nome e empresa(s) de quem está no portal. Só exibe: cada página confere o acesso com exigirPortal(). */
async function Identificacao() {
  const pessoa = await obterPessoaLogada();
  if (!pessoa || (pessoa.tipo !== "CLIENTE" && !agenteNoPortal(pessoa))) return null;
  const agente = pessoa.tipo === "AGENTE";
  const vinculos = await banco.vinculoOrganizacao.findMany({
    where: { pessoaId: pessoa.id, organizacao: { excluidoEm: null } },
    select: { organizacao: { select: { nomeFantasia: true } } },
    orderBy: { organizacao: { nomeFantasia: "asc" } },
  });
  const empresas = vinculos.map((v) => v.organizacao.nomeFantasia).join(", ");
  return (
    <div className="flex min-w-0 flex-1 items-center justify-end gap-3 text-right">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{pessoa.nome}</p>
        {empresas && <p className="truncate text-xs text-texto-secundario">{empresas}</p>}
        {agente && <p className="mt-0.5 inline-block rounded border border-nota-borda bg-nota-fundo px-1.5 py-0.5 text-xs text-nota-texto">visão de cliente</p>}
      </div>
      {agente ? (
        <Link href="/atendimento" className="shrink-0 text-sm font-semibold text-link hover:underline" title="Voltar ao atendimento">
          <span className="hidden sm:inline">Voltar ao atendimento</span>
          <span className="sm:hidden">Atendimento</span>
        </Link>
      ) : (
        <BotaoSair />
      )}
    </div>
  );
}

/** Estrutura do portal do cliente (especificação 03, seção 5): cabeçalho claro com logo, menu e conteúdo. */
export default function LayoutPortal({ children }: LayoutProps<"/portal">) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-fundo">
      <header className="border-b border-borda bg-superficie">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 pt-3">
          <Link href="/portal" aria-label="Início do portal" className="shrink-0">
            <Logo className="h-auto w-28 sm:w-36" />
          </Link>
          <Suspense fallback={null}>
            <Identificacao />
          </Suspense>
        </div>
        <div className="mx-auto mt-2 max-w-5xl px-4">
          <Suspense fallback={<MenuPortalEstatico />}>
            <MenuPortal />
          </Suspense>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}
