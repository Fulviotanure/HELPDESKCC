import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { type ReactNode, Suspense } from "react";
import { RegistrarAba } from "@/componentes/atendimento/AbasAtendimento";
import { BotaoCopiar } from "@/componentes/atendimento/BotaoCopiar";
import { MarcaSemBarra } from "@/componentes/atendimento/EstruturaAtendimento";
import { Agendamento } from "@/componentes/chamados/Agendamento";
import { OlhoPresenca } from "@/componentes/chamados/Presenca";
import { SeloStatus, SeloUrgencia } from "@/componentes/chamados/Selos";
import { formatarData, formatarDataHora } from "@/lib/datas";
import { iniciais } from "@/lib/iniciais";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { opcoesDeDestino } from "@/modulos/chamados/destinos";
import { catalogoParaFormulario, obterChamadoParaAgente } from "@/modulos/chamados/leitura";
import { ROTULO_URGENCIA, rotuloDoCanal, statusAberto, statusEncerrado, totalDeInteracoes } from "@/modulos/chamados/regras";
import { paraCampoLocal } from "@/modulos/chamados/agendamento";
import { candidatosASolicitante } from "@/modulos/chamados/solicitantes";
import {
  acaoAdicionarSolicitante,
  acaoAlterarVisibilidade,
  acaoAgendarRetorno,
  acaoAlterarDados,
  acaoAssumir,
  acaoCriarRelacionado,
  acaoDesvincular,
  acaoEncaminhar,
  acaoNotaInterna,
  acaoPresenca,
  acaoRelacionar,
  acaoRemoverSolicitante,
  acaoResponder,
} from "../acoes";
import { BlocoRelacoes, MenuOpcoes } from "./RelacoesDoTicket";
import { CaixaResposta } from "./CaixaResposta";
import { EditarTitulo } from "./EditarTitulo";
import { FiltroConversa } from "./FiltroConversa";
import { ConversaExpansivel } from "./ConversaExpansivel";
import { FormAgendamento, FormAtendimento, FormDados, FormSolicitantes, FormVisibilidade } from "./FormulariosLaterais";
import { LinhaDoTempo } from "./LinhaDoTempo";

export const metadata: Metadata = { title: "Ticket" };

function Bloco({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="rounded-cartao border border-borda bg-superficie p-3 shadow-cartao">
      <h2 className="mb-2 text-[11px] font-bold uppercase tracking-[0.06em] text-texto-secundario">{titulo}</h2>
      {children}
    </section>
  );
}

function Item({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-3 py-0.5 text-[13px]">
      <dt className="text-texto-secundario">{rotulo}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  );
}

/** Linha "rótulo: valor [copiar]"; sem valor mostra um traço e não oferece cópia. */
function LinhaCopiavel({ rotulo, valor, aria }: { rotulo: string; valor: string | null; aria: string }) {
  return (
    <>
      <dt className="text-[13px] font-semibold">{rotulo}</dt>
      <dd className="m-0 flex min-h-8 min-w-0 items-center justify-between gap-2">
        {valor ? (
          <>
            <span className="min-w-0 break-all font-mono text-xs font-semibold">{valor}</span>
            <BotaoCopiar texto={valor} rotulo={aria} />
          </>
        ) : (
          <span className="text-[13px] text-texto-secundario">não informado</span>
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
  const telefone = chamado.solicitante.telefones.find((t) => t.tipo === "WHATSAPP") ?? chamado.solicitante.telefones[0];
  const [filas, catalogo, candidatos] = await Promise.all([
    podeEditar ? opcoesDeDestino() : Promise.resolve([]), // também a janela "Criar novo" pai/filho (D-118)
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
  // D-115: mensagens públicas e ações internas que a janela "Criar novo" oferece para levar ao ticket pai ou filho.
  const itensParaLevar = chamado.interacoes.flatMap((i) => {
    if (i.tipo === "EVENTO") return [];
    const limpo = (i.texto ?? "").replace(/\s+/g, " ").trim();
    return [{ id: i.id, tipo: i.tipo, autor: i.autor?.nome ?? "Sistema", resumo: limpo.length > 160 ? `${limpo.slice(0, 157)}…` : limpo, criadoEm: i.criadoEm }];
  });

  return (
    // D-126: sem a trilha no topo; o título fica fora do quadro da conversa, encostado em cima, e a conversa vai até o fim da tela.
    // Tudo em 90% (zoom 0.9), como o navegador em 90%: letras e itens menores, mais conversa na tela.
    <div className="flex flex-col gap-4 [zoom:0.9] lg:h-full lg:min-h-0 lg:flex-row">
      <RegistrarAba numero={chamado.numero} assunto={chamado.assunto} />
      {/* Coluna do título e da conversa (à direita na tela larga, primeiro no celular) */}
      <div className="flex min-w-0 flex-col gap-2 lg:order-2 lg:min-h-0 lg:flex-1">
        <header data-empurrar="" className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
          <div className="min-w-0 flex-1">
            <EditarTitulo
              assunto={chamado.assunto}
              urgente={urgente}
              versao={chamado.versao}
              acao={podeEditar && !encerrado ? acaoAlterarDados.bind(null, chamado.id) : undefined}
            />
            {(chamado.interno || chamado.aguardandoAgenteDesde || chamado.novoNaFilaDesde) && (
              <div className="flex flex-wrap items-center gap-3 text-xs">
                {chamado.interno && <span className="rounded bg-selecao px-2 py-0.5 font-semibold">interno — o cliente não vê</span>}
                {chamado.aguardandoAgenteDesde && <span className="text-aviso">● aguardando resposta do responsável desde {formatarDataHora(chamado.aguardandoAgenteDesde)}</span>}
                {chamado.novoNaFilaDesde && <span className="text-link">● novo na fila {chamado.equipe.nome}</span>}
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SeloUrgencia urgencia={chamado.urgencia} />
            <SeloStatus status={chamado.status} />
            {podeEditar && (
              <MenuOpcoes
                numero={chamado.numero}
                assunto={chamado.assunto}
                versao={chamado.versao}
                temPai={!!chamado.pai}
                itens={itensParaLevar}
                filas={filas}
                destinoAtual={chamado.responsavelId ? `pessoa:${chamado.equipeId}:${chamado.responsavelId}` : `fila:${chamado.equipeId}`}
                rotuloDestino={chamado.responsavel ? `${chamado.responsavel.nome} · ${chamado.equipe.nome}` : `${chamado.equipe.nome} · sem agente`}
                acaoRelacionar={acaoRelacionar.bind(null, chamado.id)}
                acaoCriar={acaoCriarRelacionado.bind(null, chamado.id)}
              />
            )}
          </div>
        </header>
        <ConversaExpansivel
          className={`relative flex min-h-[60vh] min-w-0 flex-col overflow-hidden rounded-cartao border bg-superficie lg:min-h-0 lg:flex-1 ${urgente ? "border-erro" : "border-borda"}`}
        >
          <FiltroConversa
            marcador={chamado.interacoes.length}
            total={totalDeInteracoes(chamado.interacoes)}
            extra={<OlhoPresenca avisar={acaoPresenca.bind(null, chamado.id)} meuId={autor.id} />}
          >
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
        </ConversaExpansivel>
      </div>

        {/* Coluna dos dados (à esquerda na tela larga, como no Movidesk) */}
        <aside data-empurrar="" className="space-y-3 lg:relative lg:order-1 lg:w-80 lg:shrink-0 lg:overflow-y-auto lg:pr-1" aria-label="Dados do ticket">
          <Bloco titulo="Solicitante">
            {/* D-129: público (o comum) ou interno. */}
            {podeEditar && !encerrado ? (
              <FormVisibilidade acao={acaoAlterarVisibilidade.bind(null, chamado.id)} versao={chamado.versao} interno={chamado.interno} />
            ) : (
              <p className="mb-2 text-xs font-semibold">{chamado.interno ? "Interno: o cliente não vê este ticket." : "Público"}</p>
            )}
            <div className="flex items-center gap-2.5">
              <span aria-hidden="true" className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-selecao text-[13px] font-bold text-link">
                {iniciais(chamado.solicitante.nome)}
              </span>
              <div className="min-w-0 flex-1">
                <Link href={`/atendimento/tickets/${chamado.numero}/pessoa/${chamado.solicitante.id}`} className="block truncate text-[13px] font-bold text-link hover:underline">
                  {chamado.solicitante.nome}
                </Link>
                <span className="block truncate text-xs text-texto-secundario">{chamado.solicitante.email ?? "sem e-mail"}</span>
                {/* D-109: telefone logo abaixo do e-mail; o de WhatsApp primeiro (canal futuro pela API oficial). */}
                <span className="block truncate text-xs text-texto-secundario">{telefone ? `${telefone.numero}${telefone.tipo === "WHATSAPP" ? " (WhatsApp)" : ""}` : "sem telefone"}</span>
                {/* D-126: empresa (e classificação) no mesmo cartão do solicitante. */}
                {chamado.organizacao ? (
                  <Link href={`/atendimento/tickets/${chamado.numero}/empresa`} className="mt-0.5 block text-xs font-semibold uppercase text-texto hover:text-link hover:underline">
                    {chamado.organizacao.nomeFantasia}
                    {chamado.organizacao.classificacao && ` - ${chamado.organizacao.classificacao.nome}`}
                  </Link>
                ) : (
                  <span className="mt-0.5 block text-xs text-texto-secundario">sem empresa</span>
                )}
              </div>
            </div>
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
                        <Link href={`/atendimento/tickets/${chamado.numero}/pessoa/${p.id}`} className="text-link hover:underline">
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
          <section aria-labelledby="bloco-banco" className="rounded-cartao border border-primaria bg-superficie px-3 py-2 shadow-cartao ring-1 ring-primaria">
            <h2 id="bloco-banco" className="sr-only">
              Banco de dados do cliente
            </h2>
            <dl className="grid grid-cols-[2.75rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1">
              <LinhaCopiavel rotulo="DB:" valor={chamado.organizacao?.bancoDados ?? null} aria="Copiar o nome do banco de dados" />
              {chamado.organizacao?.bancoDados2 && <LinhaCopiavel rotulo="DB 2:" valor={chamado.organizacao.bancoDados2} aria="Copiar o nome do segundo banco de dados" />}
              <LinhaCopiavel rotulo="Nº:" valor={String(chamado.numero)} aria="Copiar o número do chamado" />
            </dl>
          </section>
          <Bloco titulo="Atendimento">
            {podeEditar && catalogo ? (
              <div>
                <FormDados
                  key={chamado.versao}
                  acao={acaoAlterarDados.bind(null, chamado.id)}
                  versao={chamado.versao}
                  atual={{
                    servicoId: chamado.servicoId,
                    urgencia: chamado.urgencia,
                    valores: Object.fromEntries(chamado.valores.map((v) => [v.campoId, v.valor])),
                  }}
                  servicos={catalogo.servicos}
                  orientacaoDosGrupos={catalogo.orientacaoDosGrupos}
                  camposPorServico={catalogo.camposPorServico}
                />
              </div>
            ) : (
              <dl>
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
            <div className="mt-4 border-t border-borda pt-4">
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
            </div>
            {aberto && (podeEditar || chamado.agendadoPara) && (
              <div className="mt-4 border-t border-borda pt-4">
                {podeEditar ? (
                  <FormAgendamento
                    acao={acaoAgendarRetorno.bind(null, chamado.id)}
                    versao={chamado.versao}
                    atual={{ campo: chamado.agendadoPara ? paraCampoLocal(chamado.agendadoPara) : null, texto: chamado.agendadoPara ? <Agendamento quando={chamado.agendadoPara} agora={agora} /> : null }}
                    minimo={paraCampoLocal(agora)}
                    semAgente={!chamado.responsavelId && chamado.status !== "NOVO"}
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
              {/* D-126: saiu do topo da conversa e do primeiro balão. */}
              <Item rotulo="Aberto por">
                {(chamado.criadoPor ?? chamado.solicitante).nome} · via {rotuloDoCanal(chamado.origem)}
              </Item>
              <Item rotulo="1ª resposta">{formatarDataHora(chamado.primeiraRespostaEm)}</Item>
              {chamado.resolvidoEm && <Item rotulo="Resolvido em">{formatarDataHora(chamado.resolvidoEm)}</Item>}
              {chamado.fechadoEm && <Item rotulo="Fechado em">{formatarDataHora(chamado.fechadoEm)}</Item>}
            </dl>
          </Bloco>
          {(chamado.pai || chamado.filhos.length > 0) && (
            <Bloco titulo="Tickets relacionados">
              <BlocoRelacoes
                key={chamado.versao}
                pai={chamado.pai}
                filhos={chamado.filhos}
                versao={chamado.versao}
                acaoDesvincular={podeEditar ? acaoDesvincular.bind(null, chamado.id) : undefined}
              />
            </Bloco>
          )}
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
