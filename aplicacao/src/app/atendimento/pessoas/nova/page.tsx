import type { Metadata } from "next";
import { Suspense } from "react";
import { Cabecalho } from "@/componentes/atendimento/Cabecalho";
import { exigirAlgumaPermissao } from "@/modulos/acesso/sessao";
import { opcoesOrganizacao } from "@/modulos/organizacoes/servico";
import { perfisAtribuiveis } from "@/modulos/pessoas/servico";
import { acaoCriarPessoa } from "../acoes";
import { FormularioPessoa } from "../FormularioPessoa";

export const metadata: Metadata = { title: "Nova pessoa" };

async function Conteudo() {
  const autor = await exigirAlgumaPermissao(["pessoas.cadastrar_cliente", "pessoas.cadastrar_agente"]);
  const [{ classificacoes }, perfis] = await Promise.all([opcoesOrganizacao(), perfisAtribuiveis(autor)]);
  return (
    <FormularioPessoa acao={acaoCriarPessoa} valores={{}} classificacoes={classificacoes} perfis={perfis} novo somenteLeitura={false} />
  );
}

export default function PaginaNovaPessoa() {
  return (
    <main>
      <Cabecalho titulo="Nova pessoa" trilha={[{ rotulo: "Pessoas", href: "/atendimento/pessoas" }]} />
      <Suspense fallback={null}>
        <Conteudo />
      </Suspense>
    </main>
  );
}
