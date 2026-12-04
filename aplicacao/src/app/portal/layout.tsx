import Link from "next/link";
import { TransicaoDePagina } from "@/componentes/TransicaoDePagina";
import { Suspense } from "react";
import { BotaoSair } from "@/componentes/BotaoSair";
import { EstruturaAtendimento } from "@/componentes/atendimento/EstruturaAtendimento";
import { AvatarPessoa } from "@/componentes/atendimento/AvatarPessoa";
import { MenuSuspensoPessoa } from "@/componentes/atendimento/MenuSuspensoPessoa";
import { Icone } from "@/componentes/Icones";
import { LogoBarra } from "@/componentes/atendimento/LogoBarra";
import { AbasPortal } from "@/componentes/portal/AbasPortal";
import { MenuPortal } from "@/componentes/portal/MenuPortal";
import { banco } from "@/lib/banco";
import { SeletorVisaoPortal } from "@/componentes/portal/SeletorVisaoPortal";
import { agenteNoPortal, obterPessoaLogada } from "@/modulos/acesso/sessao";
import { contarChamadosDoCliente, pessoaDoPortal } from "@/modulos/chamados/cliente";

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
  const visao = agente ? null : await pessoaDoPortal(pessoa.id);
  const empresas = vinculos.map((v) => v.organizacao.nomeFantasia).join(", ");
  const item = "flex min-h-10 w-full items-center gap-3 px-4 text-left text-texto hover:bg-hover-linha";
  return (
    <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
      {agente && <span className="shrink-0 rounded-campo bg-st-cliente-bg px-2.5 py-1 text-xs font-bold text-st-cliente-fg">Visão de cliente</span>}
      <MenuSuspensoPessoa
        rotulo={`Menu da pessoa: ${pessoa.nome}`}
        gatilho={
          <>
            <AvatarPessoa nome={pessoa.nome} foto={null} className="size-8 text-xs" />
            <span className="hidden max-w-32 truncate text-sm font-medium text-texto md:inline">{pessoa.nome.trim().split(/s+/)[0]}</span>
          </>
        }
      >
        <div className="flex items-center gap-3 border-b border-borda px-4 py-3">
          <AvatarPessoa nome={pessoa.nome} foto={null} className="size-10 shrink-0 text-sm" />
          <div className="min-w-0">
            <p className="truncate font-bold" title={pessoa.nome}>
              {pessoa.nome}
            </p>
            {empresas && <p className="truncate text-[13px] text-texto-secundario">{empresas}</p>}
            {pessoa.email && <p className="truncate text-[13px] text-texto-secundario">{pessoa.email}</p>}
          </div>
        </div>
        {visao?.ehGestorDeFato && (
          <div className="border-b border-borda px-4 py-3">
            <SeletorVisaoPortal comoSolicitante={visao.comoSolicitante} />
          </div>
        )}
        <div className="py-1">
          {agente ? (
            <Link href="/atendimento" className={item}>
              <Icone nome="pessoa" className="h-4 w-4 text-texto-secundario" />
              Voltar ao atendimento
            </Link>
          ) : (
            <Link href="/portal/meus-dados" className={item}>
              <Icone nome="pessoa" className="h-4 w-4 text-texto-secundario" />
              Meus dados
            </Link>
          )}
        </div>
        {!agente && (
          <div className="border-t border-borda py-1">
            <BotaoSair className={item}>
              <Icone nome="sair" className="h-4 w-4 text-texto-secundario" />
              Sair
            </BotaoSair>
          </div>
        )}
      </MenuSuspensoPessoa>
    </div>
  );
}

/** Menu da barra com a quantidade de chamados ao lado de Meus chamados (como no desenho). */
async function MenuPortalComContagem() {
  const pessoa = await obterPessoaLogada();
  const total = pessoa ? await contarChamadosDoCliente(pessoa.id) : undefined;
  const quem = pessoa?.tipo === "CLIENTE" ? await pessoaDoPortal(pessoa.id) : null;
  return <MenuPortal contador={total ?? undefined} gestor={!!quem && quem.empresasGestor.length > 0} />;
}

/**
 * Estrutura do portal do cliente (especificação 03, seção 5; D-078): a mesma casca do atendimento — barra lateral recolhível
 * com Início, Meus chamados e Abrir chamado, faixa superior com quem está no portal e conteúdo com rolagem própria.
 */
export default function LayoutPortal({ children }: LayoutProps<"/portal">) {
  return (
    <EstruturaAtendimento
      barra={
        <>
          <LogoBarra href="/portal" />
          <Suspense fallback={<MenuPortal />}>
            <MenuPortalComContagem />
          </Suspense>
        </>
      }
    >
      <header>
        <Suspense fallback={<div className="h-11 border-b-2 border-primaria bg-superficie" />}>
          <AbasPortal
            direita={
              <Suspense fallback={null}>
                <Identificacao />
              </Suspense>
            }
          />
        </Suspense>
      </header>
      <div id="area-conteudo" className="relative min-h-0 flex-1 overflow-y-auto bg-fundo p-4 md:px-6 md:py-5">
        <main className="mx-auto w-full max-w-5xl">
          <TransicaoDePagina>{children}</TransicaoDePagina>
        </main>
      </div>
    </EstruturaAtendimento>
  );
}
