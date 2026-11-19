import type { Metadata } from "next";
import { Suspense } from "react";
import { Cabecalho } from "@/componentes/atendimento/Cabecalho";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { opcoesOrganizacao } from "@/modulos/organizacoes/servico";
import { acaoConsultarCnpj, acaoSalvarOrganizacao } from "../acoes";
import { FormularioOrganizacao } from "../FormularioOrganizacao";

export const metadata: Metadata = { title: "Nova empresa" };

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
      consultarCnpj={acaoConsultarCnpj}
    />
  );
}

export default function PaginaNovaOrganizacao() {
  return (
    <main>
      <Cabecalho titulo="Nova empresa" trilha={[{ rotulo: "Empresas", href: "/atendimento/organizacoes" }]} />
      <Suspense fallback={null}>
        <Conteudo />
      </Suspense>
    </main>
  );
}
