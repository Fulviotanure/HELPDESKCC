import type { Metadata } from "next";
import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { Icone, type NomeIcone } from "@/componentes/Icones";
import { CronometroN1 } from "@/componentes/inicio/CronometroN1";
import { formatarData } from "@/lib/datas";
import { exigirArea } from "@/modulos/acesso/sessao";
import { metricasDaPessoa, painelN1 } from "@/modulos/inicio/metricas";
import { avisosEmVigor, listarLinks } from "@/modulos/inicio/servico";

export const metadata: Metadata = { title: "Início" };

function Cartao({ titulo, icone, acao, children, className = "" }: { titulo: string; icone: NomeIcone; acao?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`flex flex-col rounded-cartao border border-borda bg-superficie p-5 ${className}`}>
      <header className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <Icone nome={icone} className="h-5 w-5 text-link" />
          {titulo}
        </h2>
        {acao}
      </header>
      {children}
    </section>
  );
}

const linkGerenciar = "text-sm font-semibold text-link hover:underline";

function Numero({ rotulo, valor }: { rotulo: string; valor: number }) {
  return (
    <div className="rounded-campo border border-borda px-3 py-2.5">
      <p className="text-2xl font-semibold tabular-nums">{valor}</p>
      <p className="text-xs text-texto-secundario">{rotulo}</p>
    </div>
  );
}

function Indicador({ nome, valor, meta, bateu, sufixo }: { nome: string; valor: number | null; meta: number; bateu: boolean | null; sufixo: string }) {
  return (
    <div className="rounded-campo border border-borda px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-texto-secundario">{nome}</p>
        {bateu !== null && (
          <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${bateu ? "border border-sucesso text-sucesso" : "bg-erro text-erro-texto"}`}>
            {bateu ? "Meta atingida" : "Abaixo da meta"}
          </span>
        )}
      </div>
      <p className="text-2xl font-semibold tabular-nums">{valor === null ? "—" : `${valor}${sufixo}`}</p>
      <p className="text-xs text-texto-secundario">
        Meta: {meta}
        {sufixo}
      </p>
    </div>
  );
}

function GraficoSerie({ serie, meta }: { serie: { dia: string; atendidos: number }[]; meta: number }) {
  const maximo = Math.max(meta, ...serie.map((s) => s.atendidos), 1);
  return (
    <div className="mt-4">
      <p className="mb-2 text-xs font-semibold text-texto-secundario">Atendidos por dia (últimos 10 dias; linha tracejada = meta de {meta})</p>
      <div className="relative flex h-24 items-end gap-1.5" role="img" aria-label="Atendidos por dia nos últimos 10 dias">
        <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-borda-forte" style={{ bottom: `${(meta / maximo) * 100}%` }} />
        {serie.map((s) => (
          <div key={s.dia} className="flex h-full flex-1 flex-col justify-end" title={`${s.dia.split("-").reverse().slice(0, 2).join("/")}: ${s.atendidos}`}>
            <div className="w-full rounded-t-sm bg-primaria" style={{ height: `${(s.atendidos / maximo) * 100}%`, minHeight: s.atendidos > 0 ? 2 : 0 }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-1.5 text-[10px] text-texto-secundario">
        {serie.map((s) => (
          <span key={s.dia} className="flex-1 text-center tabular-nums">
            {s.dia.slice(8)}
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * Início do agente (D-051, D-080): saudação, números da própria pessoa (atendidos, CSAT, NPS, gráfico), painel da fila
 * Suporte – N1 com o cronômetro da primeira resposta, Avisos e Links úteis. Os atalhos Tickets, Configurações e Dashboard
 * saíram: já estão na barra lateral. Base de conhecimento fica de fora até a Q-08.
 */
async function Conteudo() {
  const pessoa = await exigirArea("atendimento");
  const agora = new Date();
  const [m, painel, avisos, links] = await Promise.all([metricasDaPessoa(pessoa.id, agora), painelN1(agora, 8), avisosEmVigor(pessoa), listarLinks(pessoa)]);
  const podeAvisos = pessoa.permissoes.has("avisos.gerenciar");

  return (
    <>
      <header className="mb-5">
        <h1 className="text-2xl font-semibold">Olá, {pessoa.nome.split(" ")[0]}.</h1>
      </header>
      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        <Cartao titulo="Meu atendimento" icone="pessoa">
          <div className="grid grid-cols-3 gap-2">
            <Numero rotulo="Hoje" valor={m.atendidos.dia} />
            <Numero rotulo="Semana" valor={m.atendidos.semana} />
            <Numero rotulo="Mês" valor={m.atendidos.mes} />
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <Indicador nome={`CSAT (${m.satisfacaoMes.avaliados} avaliados no mês)`} valor={m.satisfacaoMes.csat} meta={m.metas.csat} bateu={m.csatBateuMeta} sufixo="%" />
            <Indicador nome="NPS do mês" valor={m.satisfacaoMes.nps} meta={m.metas.nps} bateu={m.npsBateuMeta} sufixo="" />
          </div>
          <GraficoSerie serie={m.serie} meta={m.metas.atendidosPorDia} />
        </Cartao>

        <Cartao titulo="Fila Suporte – N1" icone="tickets">
          <p className="mb-3 text-sm text-texto-secundario">
            Primeira resposta em até {painel.metaMinutos} min. Hoje: {painel.hoje.respondidas} respondidas
            {painel.hoje.percentualNoPrazo !== null && ` · ${painel.hoje.percentualNoPrazo}% no prazo (${painel.hoje.noPrazo} no prazo, ${painel.hoje.foraDoPrazo} fora)`}.
          </p>
          {painel.esperando.length === 0 ? (
            <p className="text-sm text-texto-secundario">Nenhum chamado novo esperando resposta.</p>
          ) : (
            <ul className="space-y-2">
              {painel.esperando.map((c) => (
                <li key={c.numero} className="flex items-center justify-between gap-3 rounded-campo border border-borda px-3 py-2">
                  <Link href={`/atendimento/tickets/${c.numero}`} className="min-w-0 flex-1 text-sm hover:underline">
                    <span className="block truncate">
                      <span className="font-semibold">#{c.numero}</span> {c.assunto}
                    </span>
                    {c.empresa && <span className="block truncate text-xs text-texto-secundario">{c.empresa}</span>}
                  </Link>
                  <CronometroN1 desde={c.desde.toISOString()} inicial={c.minutos} />
                </li>
              ))}
            </ul>
          )}
        </Cartao>

        <Cartao
          titulo="Avisos"
          icone="aviso"
          acao={
            podeAvisos && (
              <Link href="/atendimento/configuracoes/avisos" className={linkGerenciar}>
                gerenciar
              </Link>
            )
          }
        >
          {avisos.length === 0 ? (
            <p className="text-sm text-texto-secundario">Nenhum aviso no momento.</p>
          ) : (
            <ul className="space-y-3">
              {avisos.map((a) => (
                <li key={a.id} className="rounded-campo border-l-4 border-aviso bg-fundo px-3 py-2">
                  <p className="text-sm font-semibold">{a.titulo}</p>
                  <p className="whitespace-pre-wrap break-words text-sm text-texto-secundario">{a.texto}</p>
                  <p className="mt-1 text-xs text-texto-secundario">
                    {a.criadoPor.nome} · {formatarData(a.criadoEm)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Cartao>

        <Cartao
          titulo="Links úteis"
          icone="link"
          acao={
            podeAvisos && (
              <Link href="/atendimento/configuracoes/avisos" className={linkGerenciar}>
                gerenciar
              </Link>
            )
          }
        >
          {links.length === 0 ? (
            <p className="text-sm text-texto-secundario">Nenhum link cadastrado.</p>
          ) : (
            <ul className="space-y-2">
              {links.map((l) => (
                <li key={l.id}>
                  <a href={l.url} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-link hover:underline">
                    {l.nome} <span aria-hidden="true">↗</span>
                  </a>
                  {l.descricao && <p className="text-xs text-texto-secundario">{l.descricao}</p>}
                </li>
              ))}
            </ul>
          )}
        </Cartao>
      </div>
    </>
  );
}

export default function PaginaInicio() {
  return (
    <main>
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Conteudo />
      </Suspense>
    </main>
  );
}
