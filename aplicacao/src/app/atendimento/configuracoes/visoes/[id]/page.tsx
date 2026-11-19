import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Cabecalho } from "@/componentes/atendimento/Cabecalho";
import { BotaoComRetorno } from "@/componentes/BotaoComRetorno";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import type { ChaveColuna } from "@/modulos/chamados/visoes/definicoes";
import { obterVisao } from "@/modulos/chamados/visoes/servico";
import { validarFiltro } from "@/modulos/chamados/visoes/validacao";
import { acaoExcluirVisao, acaoPreviaVisao, acaoRestaurarVisao, acaoSalvarVisao } from "../../acoes-visoes";
import { EditorVisao } from "../EditorVisao";
import { carregarOpcoesEditor } from "../opcoes";

export const metadata: Metadata = { title: "Visão de tickets" };

async function Conteudo({ params }: { params: PageProps<"/atendimento/configuracoes/visoes/[id]">["params"] }) {
  const autor = await exigirPermissao("visoes.gerenciar");
  const { id } = await params;
  const [visao, opcoes] = await Promise.all([obterVisao(autor, id), carregarOpcoesEditor()]);
  if (!visao) notFound();
  const filtro = validarFiltro(visao.filtros);

  return (
    <>
      <Cabecalho
        titulo={visao.nome}
        trilha={[{ rotulo: "Visões de tickets", href: "/atendimento/configuracoes/visoes" }]}
        acoes={
          visao.chaveFabrica ? (
            <BotaoComRetorno acao={acaoRestaurarVisao.bind(null, visao.id)} rotulo="Restaurar padrão" confirmar="Voltar filtros, colunas e ordenação ao padrão de fábrica?" />
          ) : (
            <BotaoComRetorno acao={acaoExcluirVisao.bind(null, visao.id)} rotulo="Excluir visão" confirmar="Excluir esta visão?" perigo />
          )
        }
      />
      {"erro" in filtro && <p className="mb-4 text-sm text-erro">O filtro salvo é inválido ({filtro.erro}); monte de novo e salve.</p>}
      <section className="rounded-cartao border border-borda bg-superficie p-6">
        <EditorVisao
          key={visao.atualizadoEm.toISOString()}
          acao={acaoSalvarVisao.bind(null, visao.id)}
          acaoPrevia={acaoPreviaVisao}
          visao={{
            nome: visao.nome,
            condicoes: "ok" in filtro ? filtro.ok.condicoes : [],
            colunas: visao.colunas as ChaveColuna[],
            ordenarPor: visao.ordenarPor as ChaveColuna,
            ordemDescendente: visao.ordemDescendente,
          }}
          opcoes={opcoes}
        />
      </section>
    </>
  );
}

export default function PaginaVisao(props: PageProps<"/atendimento/configuracoes/visoes/[id]">) {
  return (
    <main>
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Conteudo params={props.params} />
      </Suspense>
    </main>
  );
}
