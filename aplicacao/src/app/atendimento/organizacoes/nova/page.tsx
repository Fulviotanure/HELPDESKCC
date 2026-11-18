import type { Metadata } from "next";
import { Suspense } from "react";
import { Cabecalho } from "@/componentes/atendimento/Cabecalho";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { opcoesOrganizacao } from "@/modulos/organizacoes/servico";
import { acaoSalvarOrganizacao } from "../acoes";
import { FormularioOrganizacao } from "../FormularioOrganizacao";

export const metadata: Metadata = { title: "Nova organização" };

async function Conteudo() {
  await exigirPermissao("organizacoes.cadastrar");
  const { classificacoes, agentes } = await opcoesOrganizacao();
  return (
    <FormularioOrganizacao
      acao={acaoSalvarOrganizacao.bind(null, null)}
      valores={{}}
      classificacoes={classificacoes}
      agentes={agentes}
      somenteLeitura={false}
    />
  );
}

export default function PaginaNovaOrganizacao() {
  return (
    <main>
      <Cabecalho titulo="Nova organização" trilha={[{ rotulo: "Organizações", href: "/atendimento/organizacoes" }]} />
      <Suspense fallback={null}>
        <Conteudo />
      </Suspense>
    </main>
  );
}
