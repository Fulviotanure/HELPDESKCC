import type { Metadata } from "next";
import { Suspense } from "react";
import { Cabecalho } from "@/componentes/atendimento/Cabecalho";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { acaoPreviaVisao, acaoSalvarVisao } from "../../acoes-visoes";
import { EditorVisao } from "../EditorVisao";
import { carregarOpcoesEditor } from "../opcoes";

export const metadata: Metadata = { title: "Nova visão" };

async function Conteudo() {
  await exigirPermissao("visoes.gerenciar");
  const opcoes = await carregarOpcoesEditor();
  return (
    <section className="rounded-cartao border border-borda bg-superficie p-6">
      <EditorVisao acao={acaoSalvarVisao.bind(null, null)} acaoPrevia={acaoPreviaVisao} visao={null} opcoes={opcoes} />
    </section>
  );
}

export default function PaginaNovaVisao() {
  return (
    <main>
      <Cabecalho titulo="Nova visão" trilha={[{ rotulo: "Visões de tickets", href: "/atendimento/configuracoes/visoes" }]} />
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Conteudo />
      </Suspense>
    </main>
  );
}
