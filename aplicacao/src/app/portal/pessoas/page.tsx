import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BotaoRemoverFuncionario, FormFuncionario } from "@/componentes/portal/FormulariosEmpresa";
import { exigirPortal } from "@/modulos/acesso/sessao";
import { ErroPermissao } from "@/modulos/permissoes/regras";
import { listarPessoasDaEmpresa } from "@/modulos/portal/empresa-gestor";
import { acaoCadastrarFuncionario, acaoRemoverFuncionario } from "../empresa/acoes";

export const metadata: Metadata = { title: "Pessoas" };

const SITUACAO: Record<string, string> = {
  ATIVA: "Ativa",
  SEM_ACESSO: "Aguardando o 1º acesso",
  CONVIDADA: "Aguardando o 1º acesso",
  PRIMEIRO_ACESSO: "Aguardando o 1º acesso",
  AGUARDANDO_APROVACAO: "Aguardando aprovação",
  BLOQUEADA: "Bloqueada",
  RECUSADA: "Recusada",
};

/** Pessoas da empresa do Cliente admin (D-092): lista, cadastro de funcionário e remoção do vínculo. */
async function Conteudo() {
  const gestor = await exigirPortal();
  const pessoas = await listarPessoasDaEmpresa(gestor.id).catch((e) => {
    if (e instanceof ErroPermissao) redirect("/portal");
    throw e;
  });
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold leading-tight tracking-tight">Pessoas</h1>
        <p className="mt-1 text-texto-secundario">Quem da sua empresa abre e acompanha chamados. O funcionário cadastrado vê só os chamados dele.</p>
      </div>
      <section aria-label="Cadastrar funcionário" className="rounded-cartao border border-borda bg-superficie p-[18px] shadow-sm">
        <h2 className="mb-1 text-xs font-bold uppercase tracking-[0.06em] text-texto-secundario">Cadastrar funcionário</h2>
        <p className="mb-3 text-[13px] text-texto-secundario">Ele entra pelo botão “Entrar com Google”, usando o e-mail cadastrado aqui.</p>
        <FormFuncionario acao={acaoCadastrarFuncionario} />
      </section>
      <section aria-label="Pessoas da empresa" className="overflow-hidden rounded-cartao border border-borda bg-superficie shadow-sm">
        <h2 className="border-b border-borda px-[18px] py-3.5 text-xs font-bold uppercase tracking-[0.06em] text-texto-secundario">
          Pessoas da empresa ({pessoas.length})
        </h2>
        <ul className="divide-y divide-borda">
          {pessoas.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-[18px] py-3">
              <div className="min-w-0">
                <p className="truncate font-semibold">
                  {p.nome}
                  {p.gestor && <span className="ml-2 rounded-full bg-st-cliente-bg px-2 py-0.5 text-xs font-bold text-st-cliente-fg">Cliente admin</span>}
                  {p.id === gestor.id && <span className="ml-2 text-xs font-normal text-texto-secundario">(você)</span>}
                </p>
                <p className="truncate text-[13px] text-texto-secundario">
                  {p.email}
                  {p.cargo ? ` · ${p.cargo}` : ""} · {SITUACAO[p.situacaoAcesso] ?? p.situacaoAcesso}
                </p>
              </div>
              {!p.gestor && <BotaoRemoverFuncionario nome={p.nome} acao={acaoRemoverFuncionario.bind(null, p.id)} />}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export default function PaginaPessoas() {
  return (
    <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
      <Conteudo />
    </Suspense>
  );
}
