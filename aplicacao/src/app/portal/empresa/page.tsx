import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { FormEmpresa } from "@/componentes/portal/FormulariosEmpresa";
import { exigirPortal } from "@/modulos/acesso/sessao";
import { ErroPermissao } from "@/modulos/permissoes/regras";
import { obterEmpresaDoGestor } from "@/modulos/portal/empresa-gestor";
import { acaoSalvarEmpresa } from "./acoes";

export const metadata: Metadata = { title: "Empresa" };

function formatarCnpj(v: string): string {
  const d = v.replace(/\D/g, "");
  return d.length === 14 ? d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5") : v;
}

/** Empresa do Cliente admin (D-092): identificação só para leitura e contato/endereço editáveis. Outras pessoas voltam ao Início. */
async function Conteudo() {
  const pessoa = await exigirPortal();
  const empresa = await obterEmpresaDoGestor(pessoa.id).catch((e) => {
    if (e instanceof ErroPermissao) redirect("/portal");
    throw e;
  });
  const leitura: [string, string | null][] = [
    ["Razão social", empresa.razaoSocial],
    ["CNPJ", empresa.cnpjCpf ? formatarCnpj(empresa.cnpjCpf) : null],
    ["Ramo de atividade", empresa.ramoAtividade],
    ["Porte", empresa.porte],
    ["Situação cadastral", empresa.situacaoCadastral],
  ];
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold leading-tight tracking-tight">{empresa.nomeFantasia}</h1>
        <p className="mt-1 text-texto-secundario">Dados da sua empresa. Para corrigir razão social ou CNPJ, fale com o atendimento.</p>
      </div>
      <section aria-label="Identificação" className="rounded-cartao border border-borda bg-superficie p-[18px] shadow-sm">
        <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.06em] text-texto-secundario">Identificação</h2>
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {leitura.map(([rotulo, valor]) => (
            <div key={rotulo} className="min-w-0">
              <dt className="text-xs text-texto-secundario">{rotulo}</dt>
              <dd className="break-words font-medium">{valor || "—"}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section aria-label="Contato e endereço" className="rounded-cartao border border-borda bg-superficie p-[18px] shadow-sm">
        <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.06em] text-texto-secundario">Contato e endereço</h2>
        <FormEmpresa empresa={empresa} acao={acaoSalvarEmpresa} />
      </section>
    </div>
  );
}

export default function PaginaEmpresa() {
  return (
    <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
      <Conteudo />
    </Suspense>
  );
}
