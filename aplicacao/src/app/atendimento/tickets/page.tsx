import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Fragment, type ReactNode, Suspense } from "react";
import { Agendamento } from "@/componentes/chamados/Agendamento";
import { SeloStatus } from "@/componentes/chamados/Selos";
import { Icone } from "@/componentes/Icones";
import { Paginacao } from "@/componentes/Paginacao";
import { banco } from "@/lib/banco";
import { ITENS_POR_PAGINA, lerPagina } from "@/lib/busca";
import { formatarDataHora, tempoRelativo } from "@/lib/datas";
import { iniciais } from "@/lib/iniciais";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { opcoesDeDestino } from "@/modulos/chamados/destinos";
import { situacaoFila, TODAS_AS_FILAS } from "@/modulos/chamados/filas";
import { ROTULO_ORIGEM } from "@/modulos/chamados/regras";
import { type ChaveColuna, COLUNAS } from "@/modulos/chamados/visoes/definicoes";
import { contarVisoes, type LinhaLista, listarChamadosDaVisao } from "@/modulos/chamados/visoes/consulta";
import { COLUNAS_SEM_ORDENACAO } from "@/modulos/chamados/visoes/validacao";
import { SeletorFilaLista } from "./SeletorFilaLista";
import { type ColunaTabela, TabelaTickets } from "./TabelaTickets";

export const metadata: Metadata = { title: "Tickets" };

const um = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

function Data({ d, relativa, agora }: { d: Date | null; relativa?: boolean; agora: Date }) {
  if (!d) return <span className="text-texto-secundario">—</span>;
  return (
    <time dateTime={d.toISOString()} title={formatarDataHora(d)} className="whitespace-nowrap tabular-nums">
      {relativa ? tempoRelativo(d, agora) : formatarDataHora(d)}
    </time>
  );
}

/** Agente do ticket (D-068): círculo com as iniciais e o nome; sem agente, círculo tracejado e "Não assumido". */
function Agente({ nome }: { nome: string | null }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      {nome ? (
        <span aria-hidden="true" className="inline-flex size-[30px] shrink-0 items-center justify-center rounded-full bg-selecao text-[11px] font-bold text-link">
          {iniciais(nome)}
        </span>
      ) : (
        <span aria-hidden="true" className="inline-flex size-[30px] shrink-0 rounded-full border-[1.5px] border-dashed border-borda-forte" />
      )}
      <span className={`truncate ${nome ? "font-medium" : "text-texto-secundario"}`}>{nome ?? "Não assumido"}</span>
    </span>
  );
}

function celula(coluna: ChaveColuna, c: LinhaLista, agora: Date, comMeta: boolean): ReactNode {
  const href = `/atendimento/tickets/${c.numero}`;
  switch (coluna) {
    case "numero":
      return (
        <Link href={href} className={`whitespace-nowrap font-bold tabular-nums hover:underline ${c.urgencia === "URGENTE" ? "text-erro" : "text-link"}`}>
          #{c.numero}
          {c.urgencia === "URGENTE" && <span className="sr-only"> (urgente)</span>}
        </Link>
      );
    case "assunto":
      return (
        <div className="min-w-0 max-w-md">
          <Link href={href} className="block truncate font-semibold hover:text-link hover:underline" title={c.assunto}>
            {c.interno && <span className="mr-1 rounded bg-selecao px-1 text-xs">interno</span>}
            {c.aguardandoAgenteDesde && <span className="mr-1.5 inline-block size-2 rounded-full bg-aviso" title="Aguardando resposta do agente" />}
            {c.assunto}
          </Link>
          {comMeta && (
            <span className="mt-0.5 block truncate text-[13px] text-texto-secundario">
              {c.organizacao?.nomeFantasia ?? "Sem empresa"} · {c.solicitante.nome}
            </span>
          )}
        </div>
      );
    case "status":
      return <SeloStatus status={c.status} />;
    case "agendadoPara":
      return c.agendadoPara ? <Agendamento quando={c.agendadoPara} agora={agora} /> : <span className="text-texto-secundario">—</span>;
    case "solicitante":
      return c.solicitante.nome;
    case "organizacao":
      return c.organizacao?.nomeFantasia ?? "—";
    case "responsavel":
      return <Agente nome={c.responsavel?.nome ?? null} />;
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
  // Com Empresa e Solicitante em colunas próprias, a linha de baixo do assunto seria repetida: só aparece sem elas.
  const comMeta = !colunas.includes("organizacao") && !colunas.includes("solicitante");
  const podeEditar = autor.permissoes.has("chamados.editar");
  const [fila, destinos, visoes, contagens] = await Promise.all([
    situacaoFila(autor),
    podeEditar ? opcoesDeDestino() : Promise.resolve([]),
    banco.visaoChamados.findMany({ where: { ativa: true }, orderBy: [{ ordem: "asc" }, { nome: "asc" }], select: { id: true, nome: true } }),
    contarVisoes(autor),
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
  const podeExportar = autor.permissoes.has("chamados.exportar");
  const podePersonalizar = autor.permissoes.has("visoes.gerenciar");

  const filaAtual = fila.todas ? "Todas as filas" : (fila.atual?.nome ?? "nenhuma fila acompanhada");
  const opcoesFila = [
    ...(fila.podeVerTodas ? [{ valor: TODAS_AS_FILAS, rotulo: "Todas as filas" }] : []),
    ...fila.visiveis.map((f) => ({ valor: f.id, rotulo: f.nome })),
  ];

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold leading-tight tracking-[-0.01em]">Tickets</h1>
          <p className="mt-1 text-texto-secundario">
            Visão: {visao.nome} · Fila atual: {filaAtual}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <form role="search" className="relative w-[340px] max-w-full">
            <input type="hidden" name="visao" value={visaoId} />
            <label htmlFor="busca-tickets" className="sr-only">
              Buscar nesta visão
            </label>
            <Icone nome="busca" className="pointer-events-none absolute left-3 top-3.5 h-[18px] w-[18px] text-texto-secundario" />
            <input
              id="busca-tickets"
              name="busca"
              type="search"
              defaultValue={busca}
              placeholder="Buscar por número, assunto ou empresa"
              className="h-11 w-full rounded-campo border border-borda-forte bg-superficie pl-10 pr-3.5 placeholder:text-texto-secundario"
            />
          </form>
          {opcoesFila.length > 0 && <SeletorFilaLista opcoes={opcoesFila} atual={fila.todas ? TODAS_AS_FILAS : (fila.atual?.id ?? "")} />}
          {podeEditar && (
            <Link
              href="/atendimento/tickets/novo"
              className="inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-campo bg-destaque px-4 font-semibold text-destaque-texto hover:bg-destaque-hover"
            >
              <Icone nome="mais" className="h-[18px] w-[18px]" />
              Novo ticket
            </Link>
          )}
        </div>
      </header>

      <nav aria-label="Visões de tickets" className="flex flex-wrap gap-x-2 gap-y-2">
        {visoes.map((v) => {
          const ativa = v.id === visaoId;
          return (
            <Link
              key={v.id}
              href={`/atendimento/tickets?visao=${v.id}`}
              aria-current={ativa ? "page" : undefined}
              className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-3.5 font-semibold ${
                ativa ? "border-primaria bg-primaria text-primaria-texto" : "border-borda bg-superficie text-texto hover:bg-hover-linha"
              }`}
            >
              {v.nome}
              <span
                className={`inline-flex h-[22px] min-w-6 items-center justify-center rounded-full px-[7px] text-xs font-bold tabular-nums ${
                  ativa ? "bg-primaria-texto text-primaria" : "bg-selecao text-link"
                }`}
              >
                {contagens.get(v.id) ?? 0}
              </span>
            </Link>
          );
        })}
      </nav>

      {buscaCortada && (
        <p role="status" className="text-sm text-aviso">
          A busca encontrou muitos tickets; só os 2.000 mais recentes entraram. Use um termo mais específico.
        </p>
      )}
      <TabelaTickets
        colunas={cabecalhos}
        linhas={itens.map((c) => ({
          id: c.id,
          numero: c.numero,
          versao: c.versao,
          urgente: c.urgencia === "URGENTE",
          celulas: colunas.map((col) => <Fragment key={col}>{celula(col, c, agora, comMeta)}</Fragment>),
        }))}
        lote={podeEditar || podeExportar ? { filas: destinos, podeEditar, podeExportar } : null}
        barra={
          <>
            <span className="inline-flex items-center gap-2 text-sm text-texto-secundario">
              <Icone nome="ordenar" className="h-4 w-4" />
              Urgentes sempre primeiro
              {(podeEditar || podeExportar) && " · marque tickets para agir em lote ou exportar"}
            </span>
            {podePersonalizar && (
              <Link
                href={`/atendimento/configuracoes/visoes/${visaoId}`}
                className="inline-flex min-h-10 items-center gap-2 rounded-campo px-4 font-semibold text-link hover:bg-selecao"
              >
                <Icone nome="ajustes" className="h-4 w-4" />
                Personalizar visão
              </Link>
            )}
          </>
        }
        rodape={
          <Paginacao
            caminho="/atendimento/tickets"
            parametros={{ ...base, ordenar: um(sp.ordenar), desc: um(sp.desc) }}
            pagina={pagina}
            paginas={Math.max(1, Math.ceil(total / ITENS_POR_PAGINA))}
            total={total}
            semMargem
          />
        }
      />
    </div>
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
