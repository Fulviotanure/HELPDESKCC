import type { Metadata } from "next";
import { Suspense } from "react";
import { Cabecalho } from "@/componentes/atendimento/Cabecalho";
import { banco } from "@/lib/banco";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { catalogoParaFormulario } from "@/modulos/chamados/leitura";
import { ORIGENS_DO_AGENTE } from "@/modulos/chamados/regras";
import { SITUACOES_QUE_IMPEDEM } from "@/modulos/chamados/solicitantes";
import { FILA_DE_ENTRADA } from "@/modulos/permissoes/fabrica";
import { acaoAbrirChamado } from "../acoes";
import { FormularioNovoTicket, type Solicitante } from "./FormularioNovoTicket";

export const metadata: Metadata = { title: "Novo ticket" };

async function Conteudo() {
  const autor = await exigirPermissao("chamados.editar");
  const [pessoas, catalogo] = await Promise.all([
    banco.pessoa.findMany({
      where: { excluidoEm: null, tipo: { not: null }, situacaoAcesso: { notIn: ["BLOQUEADA", "RECUSADA"] } },
      orderBy: { nome: "asc" },
      take: 2000,
      select: {
        id: true,
        nome: true,
        tipo: true,
        situacaoAcesso: true,
        vinculos: { where: { organizacao: { excluidoEm: null } }, select: { organizacao: { select: { id: true, nomeFantasia: true } } } },
      },
    }),
    catalogoParaFormulario(),
  ]);
  const solicitantes: Solicitante[] = pessoas.map((p) => ({
    id: p.id,
    nome: p.nome,
    tipo: p.tipo === "AGENTE" ? "AGENTE" : "CLIENTE",
    elegivel: !SITUACOES_QUE_IMPEDEM.includes(p.situacaoAcesso),
    organizacoes: p.vinculos.map((v) => ({ id: v.organizacao.id, nome: v.organizacao.nomeFantasia })),
  }));
  return (
    <section className="rounded-cartao border border-borda bg-superficie p-6">
      <p className="mb-4 text-sm text-texto-secundario">O ticket entra na fila {FILA_DE_ENTRADA}, em “Novos”.</p>
      <FormularioNovoTicket
        acao={acaoAbrirChamado}
        solicitantes={solicitantes}
        servicos={catalogo.servicos}
        camposPorServico={catalogo.camposPorServico}
        origens={[...ORIGENS_DO_AGENTE]}
        podeAcrescentarSolicitantes={autor.permissoes.has("chamados.ver_todos")}
      />
    </section>
  );
}

export default function PaginaNovoTicket() {
  return (
    <main>
      <Cabecalho titulo="Novo ticket" trilha={[{ rotulo: "Tickets", href: "/atendimento/tickets" }]} />
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Conteudo />
      </Suspense>
    </main>
  );
}
