import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { type ReactNode, Suspense } from "react";
import { RegistrarAba } from "@/componentes/atendimento/AbasAtendimento";
import { BotaoComRetorno } from "@/componentes/BotaoComRetorno";
import { SeloStatus, SeloUrgencia } from "@/componentes/chamados/Selos";
import { banco } from "@/lib/banco";
import { formatarData, formatarDataHora } from "@/lib/datas";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { opcoesDeDestino } from "@/modulos/chamados/destinos";
import { catalogoParaFormulario, obterChamadoParaAgente, outrosChamadosDaEmpresa } from "@/modulos/chamados/leitura";
import { destinosPermitidos, ROTULO_ORIGEM, statusAberto, statusEncerrado } from "@/modulos/chamados/regras";
import { acaoAlterarDados, acaoAlterarStatus, acaoAssumir, acaoEncaminhar, acaoNotaInterna, acaoResponder } from "../acoes";
import { CaixaResposta } from "./CaixaResposta";
import { FiltroConversa } from "./FiltroConversa";
import { FormDados, FormEncaminhar, FormStatus } from "./FormulariosLaterais";
import { LinhaDoTempo } from "./LinhaDoTempo";

export const metadata: Metadata = { title: "Ticket" };

function Bloco({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="rounded-cartao border border-borda bg-superficie p-4">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-texto-secundario">{titulo}</h2>
      {children}
    </section>
  );
}

function Item({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-3 py-1 text-sm">
      <dt className="text-texto-secundario">{rotulo}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  );
}

async function Conteudo({ params }: { params: PageProps<"/atendimento/tickets/[numero]">["params"] }) {
  const autor = await exigirPermissao("chamados.ver_todos");
  const { numero } = await params;
  const chamado = await obterChamadoParaAgente(autor, numero);
  if (!chamado) notFound();
  const podeEditar = autor.permissoes.has("chamados.editar");
  const encerrado = statusEncerrado(chamado.status);

  const [outros, filas, catalogo, observaveis] = await Promise.all([
    outrosChamadosDaEmpresa(chamado.organizacaoId, chamado.id),
    podeEditar && statusAberto(chamado.status) ? opcoesDeDestino() : Promise.resolve([]),
    podeEditar && !encerrado ? catalogoParaFormulario() : Promise.resolve(null),
    podeEditar && !encerrado && chamado.organizacaoId
      ? banco.pessoa.findMany({
          where: { excluidoEm: null, vinculos: { some: { organizacaoId: chamado.organizacaoId } }, id: { not: chamado.solicitanteId } },
          orderBy: { nome: "asc" },
          take: 200,
          select: { id: true, nome: true },
        })
      : Promise.resolve([]),
  ]);

  const urgente = chamado.urgencia === "URGENTE";
  const origem = ROTULO_ORIGEM[chamado.origem].toLowerCase();

  return (
    <div className="flex flex-col gap-3 lg:h-full lg:min-h-0">
      <RegistrarAba numero={chamado.numero} assunto={chamado.assunto} />
      <header className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Trilha" className="flex min-w-0 flex-wrap items-center gap-x-2 text-sm text-texto-secundario">
          {chamado.organizacao && (
            <>
              <Link href={`/atendimento/organizacoes/${chamado.organizacao.id}`} className="truncate hover:text-link hover:underline">
                {chamado.organizacao.nomeFantasia}
              </Link>
              <span aria-hidden="true">›</span>
            </>
          )}
          <Link href={`/atendimento/pessoas/${chamado.solicitante.id}`} className="truncate hover:text-link hover:underline">
            {chamado.solicitante.nome}
          </Link>
          <span aria-hidden="true">›</span>
          <span className={`font-semibold ${urgente ? "text-erro" : "text-texto"}`}>#{chamado.numero}</span>
        </nav>
        <div className="flex flex-wrap items-center gap-2">
          <SeloUrgencia urgencia={chamado.urgencia} />
          <SeloStatus status={chamado.status} />
          {podeEditar && statusAberto(chamado.status) && chamado.responsavelId !== autor.id && (
            <BotaoComRetorno acao={acaoAssumir.bind(null, chamado.id, chamado.versao)} rotulo="Atribuir para mim" />
          )}
        </div>
      </header>

      <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1 lg:flex-row">
        {/* Coluna da conversa (à direita na tela larga, primeiro no celular) */}
        <section
          className={`flex min-w-0 flex-col rounded-cartao border bg-superficie lg:order-2 lg:min-h-0 lg:flex-1 ${urgente ? "border-erro" : "border-borda"}`}
          aria-label="Conversa"
        >
          <div className="border-b border-borda px-4 py-3">
            <h1 className="text-lg font-semibold">{chamado.assunto}</h1>
            <p className="text-xs text-texto-secundario">
              Aberto via {origem} {chamado.criadoPor && chamado.criadoPorId !== chamado.solicitanteId ? `por ${chamado.criadoPor.nome} ` : ""}para{" "}
              <strong className="text-texto">{chamado.solicitante.nome}</strong> em {formatarDataHora(chamado.criadoEm)}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
              {chamado.interno && <span className="rounded bg-selecao px-2 py-0.5 font-semibold">interno — o cliente não vê</span>}
              {chamado.aguardandoAgenteDesde && <span className="text-aviso">● aguardando resposta do responsável desde {formatarDataHora(chamado.aguardandoAgenteDesde)}</span>}
              {chamado.novoNaFilaDesde && <span className="text-link">● novo na fila {chamado.equipe.nome}</span>}
              {chamado.servico?.orientacao && <span className="text-texto-secundario">Orientação do serviço: {chamado.servico.orientacao}</span>}
            </div>
          </div>
          <FiltroConversa marcador={chamado.interacoes.length}>
            <LinhaDoTempo chamado={chamado} pessoaId={autor.id} podeEditar={podeEditar} podeEditarDeOutros={autor.permissoes.has("comentarios.editar_de_outros")} />
          </FiltroConversa>
          {podeEditar && (
            <div className="sticky bottom-0 z-10 overflow-hidden rounded-b-cartao lg:static">
              <CaixaResposta
                numero={chamado.numero}
                acaoResponder={acaoResponder.bind(null, chamado.id)}
                acaoNota={acaoNotaInterna.bind(null, chamado.id)}
                versao={chamado.versao}
                encerrado={encerrado}
              />
            </div>
          )}
        </section>

        {/* Coluna dos dados (à esquerda na tela larga, como no Movidesk) */}
        <aside className="space-y-4 lg:order-1 lg:w-96 lg:shrink-0 lg:overflow-y-auto lg:pr-1" aria-label="Dados do ticket">
            <Bloco titulo="Solicitante">
              <dl>
                <Item rotulo="Nome">
                  <Link href={`/atendimento/pessoas/${chamado.solicitante.id}`} className="text-link hover:underline">
                    {chamado.solicitante.nome}
                  </Link>
                </Item>
                <Item rotulo="E-mail">{chamado.solicitante.email ?? "—"}</Item>
                {chamado.solicitante.telefones[0] && <Item rotulo="Telefone">{chamado.solicitante.telefones[0].numero}</Item>}
                <Item rotulo="Empresa">
                  {chamado.organizacao ? (
                    <Link href={`/atendimento/organizacoes/${chamado.organizacao.id}`} className="text-link hover:underline">
                      {chamado.organizacao.nomeFantasia}
                    </Link>
                  ) : (
                    "—"
                  )}
                </Item>
                {chamado.organizacao?.classificacao && <Item rotulo="Classificação">{chamado.organizacao.classificacao.nome}</Item>}
              </dl>
            </Bloco>
            <Bloco titulo="Atendimento">
              <dl>
                <Item rotulo="Fila">{chamado.equipe.nome}</Item>
                <Item rotulo="Responsável">{chamado.responsavel?.nome ?? "—"}</Item>
                <Item rotulo="Serviço">{chamado.servico?.nome ?? "a definir"}</Item>
                <Item rotulo="Origem">{ROTULO_ORIGEM[chamado.origem]}</Item>
                <Item rotulo="Aberto em">{formatarDataHora(chamado.criadoEm)}</Item>
                <Item rotulo="1ª resposta">{formatarDataHora(chamado.primeiraRespostaEm)}</Item>
                {chamado.resolvidoEm && <Item rotulo="Resolvido em">{formatarDataHora(chamado.resolvidoEm)}</Item>}
                {chamado.fechadoEm && <Item rotulo="Fechado em">{formatarDataHora(chamado.fechadoEm)}</Item>}
              </dl>
            </Bloco>
            {podeEditar && catalogo && (
              <Bloco titulo="Dados do ticket">
                <FormDados
                  key={chamado.versao}
                  acao={acaoAlterarDados.bind(null, chamado.id)}
                  versao={chamado.versao}
                  atual={{
                    servicoId: chamado.servicoId,
                    urgencia: chamado.urgencia,
                    assunto: chamado.assunto,
                    justificativa: chamado.justificativa ?? "",
                    tags: chamado.tags.map((t) => t.tag.nome).join(", "),
                    observadorIds: chamado.observadores.map((o) => o.pessoa.id),
                    valores: Object.fromEntries(chamado.valores.map((v) => [v.campoId, v.valor])),
                  }}
                  servicos={catalogo.servicos}
                  camposPorServico={catalogo.camposPorServico}
                  pessoasObservaveis={observaveis}
                />
              </Bloco>
            )}
            {(encerrado || !podeEditar) && (
              <Bloco titulo="Dados do ticket">
                <dl>
                  <Item rotulo="Tags">{chamado.tags.map((t) => t.tag.nome).join(", ") || "—"}</Item>
                  <Item rotulo="Observadores">{chamado.observadores.map((o) => o.pessoa.nome).join(", ") || "—"}</Item>
                  {chamado.valores.map((v) => (
                    <Item key={v.campoId} rotulo={v.campo.nome}>
                      {/^\d{4}-\d{2}-\d{2}$/.test(v.valor) ? formatarData(new Date(`${v.valor}T12:00:00Z`)) : v.valor}
                    </Item>
                  ))}
                  {chamado.justificativa && <Item rotulo="Justificativa">{chamado.justificativa}</Item>}
                </dl>
              </Bloco>
            )}
            {podeEditar && !encerrado && (
              <Bloco titulo="Status">
                <FormStatus key={chamado.versao} acao={acaoAlterarStatus.bind(null, chamado.id)} versao={chamado.versao} destinos={[...destinosPermitidos(chamado.status)]} />
              </Bloco>
            )}
            {podeEditar && statusAberto(chamado.status) && (
              <Bloco titulo="Encaminhar">
                <FormEncaminhar key={chamado.versao} acao={acaoEncaminhar.bind(null, chamado.id)} versao={chamado.versao} filas={filas} />
              </Bloco>
            )}
            {chamado.avaliacaoNota !== null && (
              <Bloco titulo="Avaliação do cliente">
                <p className="text-2xl font-semibold">
                  {chamado.avaliacaoNota}
                  <span className="text-sm font-normal text-texto-secundario"> / 10</span>
                </p>
                {chamado.avaliacaoComentario && <p className="mt-2 text-sm whitespace-pre-wrap">{chamado.avaliacaoComentario}</p>}
                <p className="mt-2 text-xs text-texto-secundario">{formatarDataHora(chamado.avaliadoEm)}</p>
              </Bloco>
            )}
            {outros.length > 0 && (
              <Bloco titulo="Outros tickets abertos da empresa">
                <ul className="space-y-2 text-sm">
                  {outros.map((o) => (
                    <li key={o.numero} className="flex items-center justify-between gap-2">
                      <Link href={`/atendimento/tickets/${o.numero}`} className="truncate text-link hover:underline" title={o.assunto}>
                        #{o.numero} {o.assunto}
                      </Link>
                      <SeloStatus status={o.status} />
                    </li>
                  ))}
                </ul>
              </Bloco>
            )}
        </aside>
      </div>
    </div>
  );
}

export default function PaginaTicket(props: PageProps<"/atendimento/tickets/[numero]">) {
  return (
    <main className="lg:h-full">
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Conteudo params={props.params} />
      </Suspense>
    </main>
  );
}
