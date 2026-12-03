import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { type ReactNode, Suspense } from "react";
import { RegistrarAba } from "@/componentes/atendimento/AbasAtendimento";
import { BotaoCopiar } from "@/componentes/atendimento/BotaoCopiar";
import { MarcaSemBarra } from "@/componentes/atendimento/EstruturaAtendimento";
import { Agendamento } from "@/componentes/chamados/Agendamento";
import { SeloStatus, SeloUrgencia } from "@/componentes/chamados/Selos";
import { formatarData, formatarDataHora } from "@/lib/datas";
import { iniciais } from "@/lib/iniciais";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { opcoesDeDestino } from "@/modulos/chamados/destinos";
import { catalogoParaFormulario, obterChamadoParaAgente } from "@/modulos/chamados/leitura";
import { destinosPermitidos, ROTULO_URGENCIA, statusAberto, statusEncerrado } from "@/modulos/chamados/regras";
import { paraCampoLocal } from "@/modulos/chamados/agendamento";
import { candidatosASolicitante } from "@/modulos/chamados/solicitantes";
import {
  acaoAdicionarSolicitante,
  acaoAgendarRetorno,
  acaoAlterarDados,
  acaoAlterarStatus,
  acaoAssumir,
  acaoEncaminhar,
  acaoNotaInterna,
  acaoRemoverSolicitante,
  acaoResponder,
} from "../acoes";
import { CaixaResposta } from "./CaixaResposta";
import { FiltroConversa } from "./FiltroConversa";
import { FormAgendamento, FormAtendimento, FormCancelar, FormDados, FormSolicitantes } from "./FormulariosLaterais";
import { LinhaDoTempo } from "./LinhaDoTempo";

export const metadata: Metadata = { title: "Ticket" };

function Bloco({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="rounded-cartao border border-borda bg-superficie p-4 shadow-cartao">
      <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.06em] text-texto-secundario">{titulo}</h2>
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

/** Linha "rótulo: valor [copiar]"; sem valor mostra um traço e não oferece cópia. */
function LinhaCopiavel({ rotulo, valor, aria }: { rotulo: string; valor: string | null; aria: string }) {
  return (
    <>
      <dt className="text-sm font-semibold">{rotulo}</dt>
      <dd className="m-0 flex min-h-9 min-w-0 items-center justify-between gap-2">
        {valor ? (
          <>
            <span className="min-w-0 break-all font-mono text-[13px] font-semibold">{valor}</span>
            <BotaoCopiar texto={valor} rotulo={aria} />
          </>
        ) : (
          <span className="text-sm text-texto-secundario">não informado</span>
        )}
      </dd>
    </>
  );
}

async function Conteudo({ params }: { params: PageProps<"/atendimento/tickets/[numero]">["params"] }) {
  const autor = await exigirPermissao("chamados.ver_todos");
  const { numero } = await params;
  const chamado = await obterChamadoParaAgente(autor, numero);
  if (!chamado) notFound();
  const podeEditar = autor.permissoes.has("chamados.editar");
  const encerrado = statusEncerrado(chamado.status);
  const aberto = statusAberto(chamado.status);

  const adicionais = chamado.solicitantesAdicionais.map((s) => s.pessoa);
  const [filas, catalogo, candidatos] = await Promise.all([
    podeEditar && aberto ? opcoesDeDestino() : Promise.resolve([]),
    podeEditar && !encerrado ? catalogoParaFormulario() : Promise.resolve(null),
    podeEditar && !encerrado
      ? candidatosASolicitante(autor, {
          solicitanteId: chamado.solicitanteId,
          organizacaoId: chamado.organizacaoId,
          interno: chamado.interno,
          adicionaisIds: adicionais.map((p) => p.id),
        })
      : Promise.resolve([]),
  ]);

  // Com vários solicitantes, quem deu a nota está no evento de fechamento (auditoria da fase 3, B8).
  const avaliador = [...chamado.interacoes]
    .reverse()
    .find((i) => i.evento === "STATUS_ALTERADO" && typeof (i.depois as { nota?: unknown } | null)?.nota === "number")?.autor?.nome;
  const agora = new Date();
  const urgente = chamado.urgencia === "URGENTE";
  const podeCancelar = podeEditar && destinosPermitidos(chamado.status).includes("CANCELADO");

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
        </div>
      </header>

      <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1 lg:flex-row">
        {/* Coluna da conversa (à direita na tela larga, primeiro no celular) */}
        <section
          className={`relative flex min-w-0 flex-col rounded-cartao border bg-superficie lg:order-2 lg:min-h-0 lg:flex-1 ${urgente ? "border-erro" : "border-borda"}`}
          aria-label="Conversa"
        >
          <div className="border-b border-borda px-4 py-3">
            <h1 className="text-lg font-semibold">{chamado.assunto}</h1>
            <p className="text-xs text-texto-secundario">
              Aberto {chamado.criadoPor && chamado.criadoPorId !== chamado.solicitanteId ? `por ${chamado.criadoPor.nome} ` : ""}para{" "}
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
            <CaixaResposta
              numero={chamado.numero}
              acaoResponder={acaoResponder.bind(null, chamado.id)}
              acaoNota={acaoNotaInterna.bind(null, chamado.id)}
              versao={chamado.versao}
              encerrado={encerrado}
            />
          )}
        </section>

        {/* Coluna dos dados (à esquerda na tela larga, como no Movidesk) */}
        <aside className="space-y-4 lg:order-1 lg:w-96 lg:shrink-0 lg:overflow-y-auto lg:pr-1" aria-label="Dados do ticket">
          <Bloco titulo="Solicitante">
            <div className="mb-2 flex items-center gap-3">
              <span aria-hidden="true" className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-selecao text-[15px] font-bold text-link">
                {iniciais(chamado.solicitante.nome)}
              </span>
              <div className="min-w-0 flex-1">
                <Link href={`/atendimento/pessoas/${chamado.solicitante.id}`} className="block truncate text-[15px] font-bold text-link hover:underline">
                  {chamado.solicitante.nome}
                </Link>
                <span className="block truncate text-[13px] text-texto-secundario">{chamado.solicitante.email ?? "sem e-mail"}</span>
              </div>
            </div>
            <dl>
              {chamado.solicitante.telefones[0] && <Item rotulo="Telefone">{chamado.solicitante.telefones[0].numero}</Item>}
              {chamado.organizacao?.classificacao && <Item rotulo="Classificação">{chamado.organizacao.classificacao.nome}</Item>}
            </dl>
            {podeEditar && !encerrado ? (
              <FormSolicitantes
                acaoAdicionar={acaoAdicionarSolicitante.bind(null, chamado.id)}
                acaoRemover={acaoRemoverSolicitante.bind(null, chamado.id)}
                versao={chamado.versao}
                adicionais={adicionais}
                candidatos={candidatos}
              />
            ) : (
              adicionais.length > 0 && (
                <div className="mt-3 border-t border-borda pt-3">
                  <h3 className="mb-1 text-sm font-semibold">Outros solicitantes</h3>
                  <ul className="space-y-1 text-sm">
                    {adicionais.map((p) => (
                      <li key={p.id}>
                        <Link href={`/atendimento/pessoas/${p.id}`} className="text-link hover:underline">
                          {p.nome}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            )}
          </Bloco>
          {/* Banco de dados do cliente e número do chamado, em destaque e com botão de copiar (D-055). Só agentes chegam aqui. */}
          <section aria-labelledby="bloco-banco" className="rounded-cartao border border-primaria bg-superficie p-4 shadow-cartao ring-1 ring-primaria">
            <h2 id="bloco-banco" className="sr-only">
              Banco de dados do cliente
            </h2>
            <dl className="grid grid-cols-[3rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2">
              <LinhaCopiavel rotulo="DB:" valor={chamado.organizacao?.bancoDados ?? null} aria="Copiar o nome do banco de dados" />
              {chamado.organizacao?.bancoDados2 && <LinhaCopiavel rotulo="DB 2:" valor={chamado.organizacao.bancoDados2} aria="Copiar o nome do segundo banco de dados" />}
              <LinhaCopiavel rotulo="Nº:" valor={String(chamado.numero)} aria="Copiar o número do chamado" />
            </dl>
          </section>
          <Bloco titulo="Atendimento">
            {podeEditar && aberto && filas.length > 0 ? (
              <FormAtendimento
                acaoEncaminhar={acaoEncaminhar.bind(null, chamado.id)}
                acaoAssumir={acaoAssumir.bind(null, chamado.id, chamado.versao)}
                versao={chamado.versao}
                filas={filas}
                filaId={chamado.equipeId}
                filaNome={chamado.equipe.nome}
                responsavelId={chamado.responsavelId}
                responsavelNome={chamado.responsavel?.nome ?? null}
                meuId={autor.id}
              />
            ) : (
              <dl>
                <Item rotulo="Fila">{chamado.equipe.nome}</Item>
                <Item rotulo="Agente">{chamado.responsavel?.nome ?? "Não assumido"}</Item>
              </dl>
            )}
            {podeEditar && catalogo ? (
              <div className="mt-4 border-t border-borda pt-4">
                <FormDados
                  key={chamado.versao}
                  acao={acaoAlterarDados.bind(null, chamado.id)}
                  versao={chamado.versao}
                  atual={{
                    servicoId: chamado.servicoId,
                    urgencia: chamado.urgencia,
                    assunto: chamado.assunto,
                    justificativa: chamado.justificativa ?? "",
                    valores: Object.fromEntries(chamado.valores.map((v) => [v.campoId, v.valor])),
                  }}
                  servicos={catalogo.servicos}
                  camposPorServico={catalogo.camposPorServico}
                />
              </div>
            ) : (
              <dl className="mt-2 border-t border-borda pt-2">
                <Item rotulo="Serviço">{chamado.servico?.nome ?? "a definir"}</Item>
                <Item rotulo="Urgência">{ROTULO_URGENCIA[chamado.urgencia]}</Item>
                {chamado.valores.map((v) => (
                  <Item key={v.campoId} rotulo={v.campo.nome}>
                    {/^\d{4}-\d{2}-\d{2}$/.test(v.valor) ? formatarData(new Date(`${v.valor}T12:00:00Z`)) : v.valor}
                  </Item>
                ))}
                {chamado.justificativa && <Item rotulo="Justificativa">{chamado.justificativa}</Item>}
              </dl>
            )}
            {aberto && (podeEditar || chamado.agendadoPara) && (
              <div className="mt-4 border-t border-borda pt-4">
                {podeEditar ? (
                  <FormAgendamento
                    acao={acaoAgendarRetorno.bind(null, chamado.id)}
                    versao={chamado.versao}
                    atual={{ campo: chamado.agendadoPara ? paraCampoLocal(chamado.agendadoPara) : null, texto: chamado.agendadoPara ? <Agendamento quando={chamado.agendadoPara} agora={agora} /> : null }}
                    minimo={paraCampoLocal(agora)}
                    semAgente={!chamado.responsavelId}
                  />
                ) : (
                  chamado.agendadoPara && (
                    <dl>
                      <Item rotulo="Retorno agendado">
                        <Agendamento quando={chamado.agendadoPara} agora={agora} />
                      </Item>
                    </dl>
                  )
                )}
              </div>
            )}
            <dl className="mt-3 border-t border-borda pt-2">
              <Item rotulo="Aberto em">{formatarDataHora(chamado.criadoEm)}</Item>
              <Item rotulo="1ª resposta">{formatarDataHora(chamado.primeiraRespostaEm)}</Item>
              {chamado.resolvidoEm && <Item rotulo="Resolvido em">{formatarDataHora(chamado.resolvidoEm)}</Item>}
              {chamado.fechadoEm && <Item rotulo="Fechado em">{formatarDataHora(chamado.fechadoEm)}</Item>}
            </dl>
            {/* D-079: sem agente o status não muda (o servidor também recusa); cancelar é mudança de status. */}
            {podeCancelar && chamado.responsavelId && <FormCancelar key={chamado.versao} acao={acaoAlterarStatus.bind(null, chamado.id)} versao={chamado.versao} />}
            {podeCancelar && !chamado.responsavelId && <p className="mt-3 text-xs text-texto-secundario">Assuma o ticket para mudar o status ou cancelar.</p>}
          </Bloco>
          {chamado.avaliacaoNota !== null && (
            <Bloco titulo="Avaliação do cliente">
              <p className="text-2xl font-semibold">
                {chamado.avaliacaoNota}
                <span className="text-sm font-normal text-texto-secundario"> / 10</span>
              </p>
              {chamado.avaliacaoComentario && <p className="mt-2 text-sm whitespace-pre-wrap">{chamado.avaliacaoComentario}</p>}
              <p className="mt-2 text-xs text-texto-secundario">
                {avaliador ? `${avaliador} · ` : ""}
                {formatarDataHora(chamado.avaliadoEm)}
              </p>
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
      {/* A tela do ticket usa a largura toda, sem barra lateral (D-064, D-069). Fica fora do Suspense para não piscar. */}
      <MarcaSemBarra />
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Conteudo params={props.params} />
      </Suspense>
    </main>
  );
}
