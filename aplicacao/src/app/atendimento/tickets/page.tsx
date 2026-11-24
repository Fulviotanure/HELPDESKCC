import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Fragment, type ReactNode, Suspense } from "react";
import { Cabecalho } from "@/componentes/atendimento/Cabecalho";
import { SeloStatus } from "@/componentes/chamados/Selos";
import { Paginacao } from "@/componentes/Paginacao";
import { banco } from "@/lib/banco";
import { ITENS_POR_PAGINA, lerPagina } from "@/lib/busca";
import { formatarDataHora, tempoRelativo } from "@/lib/datas";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { opcoesDeDestino } from "@/modulos/chamados/destinos";
import { situacaoFila } from "@/modulos/chamados/filas";
import { ROTULO_ORIGEM } from "@/modulos/chamados/regras";
import { type ChaveColuna, COLUNAS, FILA_ATUAL } from "@/modulos/chamados/visoes/definicoes";
import { type LinhaLista, listarChamadosDaVisao } from "@/modulos/chamados/visoes/consulta";
import { COLUNAS_SEM_ORDENACAO } from "@/modulos/chamados/visoes/validacao";
import { type ColunaTabela, TabelaTickets } from "./TabelaTickets";

export const metadata: Metadata = { title: "Tickets" };

const um = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

function Data({ d, relativa, agora }: { d: Date | null; relativa?: boolean; agora: Date }) {
  if (!d) return <span className="text-texto-secundario">—</span>;
  return (
    <time dateTime={d.toISOString()} title={formatarDataHora(d)} className="whitespace-nowrap">
      {relativa ? tempoRelativo(d, agora) : formatarDataHora(d)}
    </time>
  );
}

function celula(coluna: ChaveColuna, c: LinhaLista, agora: Date): ReactNode {
  const href = `/atendimento/tickets/${c.numero}`;
  switch (coluna) {
    case "numero":
      return (
        <Link href={href} className={`whitespace-nowrap font-semibold hover:underline ${c.urgencia === "URGENTE" ? "text-erro" : "text-link"}`}>
          #{c.numero}
          {c.urgencia === "URGENTE" && <span className="sr-only"> (urgente)</span>}
        </Link>
      );
    case "assunto":
      return (
        <Link href={href} className="block max-w-md truncate font-medium hover:underline" title={c.assunto}>
          {c.interno && <span className="mr-1 rounded bg-selecao px-1 text-xs">interno</span>}
          {c.aguardandoAgenteDesde && <span className="mr-1 inline-block h-2 w-2 rounded-full bg-aviso" title="Aguardando resposta do agente" />}
          {c.assunto}
        </Link>
      );
    case "status":
      return <SeloStatus status={c.status} />;
    case "solicitante":
      return c.solicitante.nome;
    case "organizacao":
      return c.organizacao?.nomeFantasia ?? "—";
    case "responsavel":
      return c.responsavel?.nome ?? <span className="text-texto-secundario italic">Não assumido</span>;
    case "equipe":
      return c.equipe.nome;
    case "servico":
      return c.servico?.nome ?? <span className="text-texto-secundario">a definir</span>;
    case "tipo":
      return "Requisição";
    case "origem":
      return ROTULO_ORIGEM[c.origem];
    case "tags":
      return c.tags.map((t) => t.tag.nome).join(", ") || "—";
    case "atualizadoEm":
      return <Data d={c.atualizadoEm} relativa agora={agora} />;
    case "aguardandoAgenteDesde":
      return <Data d={c.aguardandoAgenteDesde} relativa agora={agora} />;
    case "criadoEm":
    case "primeiraRespostaEm":
    case "resolvidoEm":
    case "fechadoEm":
      return <Data d={c[coluna]} agora={agora} />;
  }
}

async function Lista({ searchParams }: { searchParams: PageProps<"/atendimento/tickets">["searchParams"] }) {
  const autor = await exigirPermissao("chamados.ver_todos");
  const sp = await searchParams;
  const visaoId = um(sp.visao);
  if (!visaoId) {
    const primeira = await banco.visaoChamados.findFirst({ where: { ativa: true }, orderBy: [{ ordem: "asc" }, { nome: "asc" }], select: { id: true } });
    if (!primeira) return <p className="text-sm text-texto-secundario">Nenhuma visão ativa. Peça ao administrador para configurar.</p>;
    redirect(`/atendimento/tickets?visao=${primeira.id}`);
  }
  const busca = um(sp.busca);
  const resultado = await listarChamadosDaVisao(autor, visaoId, {
    busca,
    ordenarPor: um(sp.ordenar),
    desc: um(sp.desc) === "1",
    pagina: lerPagina(sp.pagina),
  });
  if (!resultado) notFound();
  const { visao, itens, total, pagina, coluna, desc, buscaCortada } = resultado;
  const colunas = visao.colunas.filter((c): c is ChaveColuna => c in COLUNAS);
  const usaFila = visao.filtro.condicoes.some((c) => c.campo === "equipe" && c.valores.includes(FILA_ATUAL));
  const [fila, destinos] = await Promise.all([
    usaFila ? situacaoFila(autor) : Promise.resolve(null),
    autor.permissoes.has("chamados.editar") ? opcoesDeDestino() : Promise.resolve([]),
  ]);

  const base = { visao: visaoId, busca };
  const link = (extra: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...base, ...extra })) if (v) q.set(k, v);
    return `/atendimento/tickets?${q}`;
  };
  const cabecalhos: ColunaTabela[] = colunas.map((c) => ({
    chave: c,
    rotulo: COLUNAS[c].rotulo,
    hrefOrdenar: COLUNAS_SEM_ORDENACAO.includes(c) ? null : link({ ordenar: c, desc: coluna === c && !desc ? "1" : undefined }),
    ordem: coluna === c ? (desc ? "desc" : "asc") : null,
  }));
  const agora = new Date();
  const podeEditar = autor.permissoes.has("chamados.editar");
  const podeExportar = autor.permissoes.has("chamados.exportar");

  return (
    <>
      <Cabecalho
        titulo={visao.nome}
        trilha={[{ rotulo: "Tickets", href: "/atendimento/tickets" }]}
        acoes={
          podeEditar && (
            <Link href="/atendimento/tickets/novo" className="rounded-campo bg-primaria px-4 py-2 text-sm font-semibold text-primaria-texto hover:bg-primaria-hover">
              Novo ticket
            </Link>
          )
        }
      />
      {fila && (
        <p className="mb-3 text-sm text-texto-secundario">
          Fila: <strong>{fila.todas ? "todas as filas" : (fila.atual?.nome ?? "nenhuma fila acompanhada")}</strong> (troque no menu, embaixo do seu nome)
        </p>
      )}
      <form className="mb-4 flex flex-wrap gap-2" role="search">
        <input type="hidden" name="visao" value={visaoId} />
        <input
          name="busca"
          defaultValue={busca}
          placeholder="Número, assunto, solicitante ou empresa"
          aria-label="Buscar nesta visão"
          className="min-w-64 flex-1 rounded-campo border border-borda bg-superficie px-3 py-2 text-sm"
        />
        <button type="submit" className="rounded-campo border border-borda bg-superficie px-4 py-2 text-sm font-semibold hover:bg-selecao">
          Buscar
        </button>
      </form>
      {buscaCortada && (
        <p role="status" className="mb-3 text-sm text-aviso">A busca encontrou muitos tickets; só os 2.000 mais recentes entraram. Use um termo mais específico.</p>
      )}
      <TabelaTickets
        colunas={cabecalhos}
        linhas={itens.map((c) => ({ id: c.id, numero: c.numero, versao: c.versao, urgente: c.urgencia === "URGENTE", celulas: colunas.map((col) => <Fragment key={col}>{celula(col, c, agora)}</Fragment>) }))}
        lote={podeEditar || podeExportar ? { filas: destinos, podeEditar, podeExportar } : null}
      />
      <Paginacao
        caminho="/atendimento/tickets"
        parametros={{ ...base, ordenar: um(sp.ordenar), desc: um(sp.desc) }}
        pagina={pagina}
        paginas={Math.max(1, Math.ceil(total / ITENS_POR_PAGINA))}
        total={total}
      />
    </>
  );
}

export default function PaginaTickets(props: PageProps<"/atendimento/tickets">) {
  return (
    <main>
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Lista searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}
