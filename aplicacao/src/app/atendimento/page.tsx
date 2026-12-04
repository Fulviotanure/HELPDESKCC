import type { Metadata } from "next";
import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { Icone, type NomeIcone } from "@/componentes/Icones";
import { CartaoCronometroN1, ChipPrazo } from "@/componentes/inicio/CronometroN1";
import { exigirArea } from "@/modulos/acesso/sessao";
import { situacaoFila } from "@/modulos/chamados/filas";
import { metricasDaPessoa, painelN1 } from "@/modulos/inicio/metricas";
import { avisosEmVigor, listarLinks } from "@/modulos/inicio/servico";

export const metadata: Metadata = { title: "Início" };

type Periodo = "dia" | "semana" | "mes";
const PERIODOS: { valor: Periodo; rotulo: string }[] = [
  { valor: "dia", rotulo: "Dia" },
  { valor: "semana", rotulo: "Semana" },
  { valor: "mes", rotulo: "Mês" },
];
const BASE_PERIODO: Record<Periodo, string> = { dia: "hoje", semana: "nesta semana", mes: "neste mês" };

function periodoDaUrl(v: string | string[] | undefined): Periodo {
  const x = Array.isArray(v) ? v[0] : v;
  return x === "dia" || x === "mes" ? x : "semana";
}

const dataHoje = (agora: Date) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric" }).format(agora);
const numeroBr = (n: number) => String(n).replace(".", ",");

function Painel({ id, titulo, icone, sub, acao, children }: { id: string; titulo: string; icone: NomeIcone; sub?: ReactNode; acao?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="min-w-0 rounded-cartao border border-borda bg-superficie p-5 shadow-cartao">
      <div className="mb-3.5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 id={id} className="flex items-center gap-2.5 text-base font-bold">
            <Icone nome={icone} className="h-[18px] w-[18px] shrink-0 text-texto-secundario" />
            {titulo}
          </h2>
          {sub && <p className="mt-1 text-[13px] text-texto-secundario">{sub}</p>}
        </div>
        {acao}
      </div>
      {children}
    </section>
  );
}

const linkGerenciar = "shrink-0 font-semibold text-link hover:underline";
const rotuloMaiusculo = "text-xs font-bold uppercase tracking-[0.06em] text-texto-secundario";

function Quadro({ rotulo, atendidos, avaliados, meta }: { rotulo: string; atendidos: number; avaliados: number; meta?: number }) {
  const pct = atendidos ? Math.round((avaliados / atendidos) * 100) : 0;
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-[10px] border border-borda bg-superficie p-4">
      <span className={rotuloMaiusculo}>{rotulo}</span>
      <span className="text-[40px] font-bold leading-none tracking-[-0.02em] tabular-nums">{atendidos}</span>
      <span className="text-[13px] text-texto-secundario">chamados atendidos</span>
      <div className="mt-1 flex flex-col gap-1.5">
        <div className="flex justify-between gap-2 text-[13px]">
          <span>Avaliados</span>
          <span>
            <strong className="tabular-nums">{avaliados}</strong> de {atendidos} · {pct}%
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-borda" aria-hidden="true">
          <span className="block h-full rounded-full bg-primaria" style={{ width: `${pct}%` }} />
        </div>
      </div>
      {meta !== undefined && atendidos >= meta && (
        <span className="inline-flex h-[22px] items-center self-start rounded-full bg-st-resolvido-bg px-2.5 text-xs font-bold text-st-resolvido-fg">Meta de {meta} por dia: atingida</span>
      )}
    </div>
  );
}

function Anel({ nome, valor, meta, sufixo }: { nome: string; valor: number | null; meta: number; sufixo: string }) {
  const ok = valor !== null && valor >= meta;
  const traco = valor === null ? 0 : Math.max(0, Math.min(100, valor)) * 2.513;
  const chip = valor === null ? "Sem avaliações" : ok ? "Meta atingida" : sufixo ? "Abaixo da meta" : `${numeroBr(Math.round((meta - valor) * 10) / 10)} pontos abaixo da meta`;
  return (
    <div className="flex items-center gap-4 rounded-[10px] border border-borda bg-superficie p-4">
      <div className="relative size-[92px] shrink-0">
        <svg viewBox="0 0 100 100" className="size-[92px] -rotate-90" aria-hidden="true">
          <circle cx="50" cy="50" r="40" fill="none" strokeWidth="9" className="stroke-borda" />
          {valor !== null && <circle cx="50" cy="50" r="40" fill="none" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${traco.toFixed(1)} 251.3`} className={ok ? "stroke-sucesso" : "stroke-aviso"} />}
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-[22px] font-bold tabular-nums">{valor === null ? "—" : `${numeroBr(valor)}${sufixo}`}</span>
      </div>
      <div className="min-w-0">
        <div className={rotuloMaiusculo}>{nome}</div>
        <p className="mb-1.5 mt-1 text-[13px] text-texto-secundario">
          Meta: {meta}
          {sufixo} ou mais
        </p>
        <span
          className={`inline-flex h-[22px] items-center rounded-full px-2.5 text-xs font-bold ${
            valor === null ? "bg-st-fechado-bg text-st-fechado-fg" : ok ? "bg-st-resolvido-bg text-st-resolvido-fg" : "bg-st-cliente-bg text-st-cliente-fg"
          }`}
        >
          {chip}
        </span>
      </div>
    </div>
  );
}

function Grafico({ serie, meta }: { serie: { dia: string; atendidos: number; futuro: boolean }[]; meta: number }) {
  const maximo = Math.max(Math.ceil((Math.max(meta, ...serie.map((s) => s.atendidos)) * 1.25) / 5) * 5, 5);
  const linhas = [0, Math.round(maximo * 0.4), Math.round(maximo * 0.8)].filter((v) => v !== meta);
  const pct = (v: number) => `${(v / maximo) * 100}%`;
  const hoje = serie.findLastIndex((s) => !s.futuro);
  const passados = serie.filter((s) => !s.futuro).map((s) => s.atendidos);
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[560px]">
        <div
          className="relative ml-[34px] mt-2 flex h-[200px] items-end gap-1 border-b border-borda-forte pr-1"
          role="img"
          aria-label={`Chamados atendidos por dia no mês, de ${Math.min(...passados)} a ${Math.max(...passados)} até hoje, com meta de ${meta}`}
        >
          <div className="pointer-events-none absolute -left-[34px] inset-y-0 right-0" aria-hidden="true">
            {linhas.map((v) => (
              <div key={v} className="absolute inset-x-0 border-t border-borda" style={{ bottom: pct(v) }}>
                <span className="absolute -top-[9px] left-0 w-7 text-right text-[11px] text-texto-secundario">{v}</span>
              </div>
            ))}
            <div className="absolute inset-x-0 border-t-2 border-dashed border-aviso" style={{ bottom: pct(meta) }}>
              <span className="absolute -top-[9px] left-0 w-7 text-right text-[11px] font-bold text-aviso">{meta}</span>
            </div>
          </div>
          {serie.map((s, i) => (
            <div key={s.dia} className="relative z-[1] flex h-full min-w-0 flex-1 flex-col items-center justify-end" title={s.futuro ? undefined : `${s.dia.slice(8)}/${s.dia.slice(5, 7)}: ${s.atendidos}`}>
              {!s.futuro && s.atendidos > 0 && <b className="mb-1 text-[10px] tabular-nums">{s.atendidos}</b>}
              {!s.futuro && <i className={`block w-full max-w-11 rounded-t bg-primaria ${i === hoje ? "" : "opacity-55"}`} style={{ height: pct(s.atendidos) }} />}
            </div>
          ))}
        </div>
        <div className="ml-[34px] mt-1.5 flex gap-1 pr-1" aria-hidden="true">
          {serie.map((s, i) => (
            <span key={s.dia} className={`min-w-0 flex-1 text-center text-[10px] tabular-nums ${i === hoje ? "font-bold text-texto" : "text-texto-secundario"}`}>
              {Number(s.dia.slice(8))}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Início do agente (D-051, D-080; desenho Início): saudação com a data e o Cargo, coluna principal com a fila Suporte – N1
 * (cronômetro da primeira resposta), Meu atendimento, Satisfação (Dia/Semana/Mês) e Atendidos por dia; coluna lateral com
 * Avisos e Links úteis. Base de conhecimento fica de fora até a Q-08.
 */
async function Conteudo({ searchParams }: { searchParams: PageProps<"/atendimento">["searchParams"] }) {
  const pessoa = await exigirArea("atendimento");
  const periodo = periodoDaUrl((await searchParams).periodo);
  const agora = new Date();
  const [m, painel, avisos, links, fila] = await Promise.all([
    metricasDaPessoa(pessoa.id, agora),
    painelN1(agora, 3, true),
    avisosEmVigor(pessoa),
    listarLinks(pessoa),
    situacaoFila(pessoa),
  ]);
  const podeAvisos = pessoa.permissoes.has("avisos.gerenciar");
  const cargo = fila.todas ? "Todas as filas" : (fila.atual?.nome ?? "nenhuma fila");
  const sat = m.satisfacao[periodo];
  const gerenciar = podeAvisos ? (
    <Link href="/atendimento/configuracoes/avisos" className={linkGerenciar}>
      gerenciar
    </Link>
  ) : undefined;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold leading-tight tracking-tight">Olá, {pessoa.nome.split(" ")[0]}.</h1>
        <p className="mt-1 text-texto-secundario">
          Seu atendimento de hoje, {dataHoje(agora)}. Cargo atual: {cargo}.
        </p>
      </div>
      <div className="grid items-start gap-4 min-[1101px]:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Painel
            id="p-fila"
            titulo="Fila Suporte – N1: primeira resposta"
            icone="relogio"
            sub={`Chamados novos esperando o primeiro retorno. A meta é responder em até ${painel.metaMinutos} minutos. O cronômetro para quando o agente responde.`}
          >
            {painel.esperando.length === 0 ? (
              <p className="text-texto-secundario">Nenhum chamado novo esperando resposta.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {painel.esperando.map((c) => (
                  <CartaoCronometroN1 key={c.numero} numero={c.numero} assunto={c.assunto} empresa={c.empresa} desde={c.desde.toISOString()} inicial={Math.max(0, Math.floor((agora.getTime() - c.desde.getTime()) / 1000))} />
                ))}
              </div>
            )}
            <div className="mt-3.5 flex flex-wrap items-center gap-2.5 border-t border-borda pt-3.5 text-texto-secundario">
              <span>Primeira resposta hoje:</span>
              <ChipPrazo fora={false}>
                <strong className="tabular-nums">{painel.hoje.noPrazo}</strong>
              </ChipPrazo>
              <ChipPrazo fora>
                <strong className="tabular-nums">{painel.hoje.foraDoPrazo}</strong>
              </ChipPrazo>
              {painel.hoje.esperandoAtrasados > 0 && (
                <span className="text-[13px]">
                  ({painel.hoje.esperandoAtrasados} ainda sem resposta)
                </span>
              )}
              {painel.hoje.percentualNoPrazo !== null && <span className="ml-auto font-semibold text-texto">{painel.hoje.percentualNoPrazo}% no prazo</span>}
            </div>
          </Painel>

          <Painel id="p-met" titulo="Meu atendimento" icone="grafico" sub="Chamados em que você respondeu ao cliente, e quantos deles o cliente avaliou.">
            <div className="grid gap-3 sm:grid-cols-3">
              <Quadro rotulo="Hoje" atendidos={m.atendidos.dia} avaliados={m.satisfacao.dia.avaliados} meta={m.metas.atendidosPorDia} />
              <Quadro rotulo="Esta semana" atendidos={m.atendidos.semana} avaliados={m.satisfacao.semana.avaliados} />
              <Quadro rotulo="Este mês" atendidos={m.atendidos.mes} avaliados={m.satisfacao.mes.avaliados} />
            </div>
          </Painel>

          <Painel
            id="p-sat"
            titulo="Satisfação dos clientes"
            icone="confirmar"
            sub={`Sobre os chamados avaliados: ${sat.avaliados} ${sat.avaliados === 1 ? "avaliação" : "avaliações"} ${BASE_PERIODO[periodo]}.`}
            acao={
              <nav aria-label="Período" className="inline-flex shrink-0 overflow-hidden rounded-campo border border-borda-forte">
                {PERIODOS.map((p, i) => {
                  const ativo = p.valor === periodo;
                  return (
                    <Link
                      key={p.valor}
                      href={p.valor === "semana" ? "/atendimento" : `/atendimento?periodo=${p.valor}`}
                      aria-current={ativo ? "true" : undefined}
                      scroll={false}
                      className={`inline-flex min-h-9 items-center px-3.5 font-semibold ${i > 0 ? "border-l border-borda-forte" : ""} ${
                        ativo ? "bg-primaria text-primaria-texto" : "bg-superficie text-texto hover:bg-hover-linha"
                      }`}
                    >
                      {p.rotulo}
                    </Link>
                  );
                })}
              </nav>
            }
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Anel nome="CSAT" valor={sat.csat} meta={m.metas.csat} sufixo="%" />
              <Anel nome="NPS" valor={sat.nps} meta={m.metas.nps} sufixo="" />
            </div>
          </Painel>

          <Painel id="p-graf" titulo="Atendidos por dia" icone="grafico" sub={`Mês inteiro, do dia 1 ao ${m.serie.length}; hoje em destaque. A linha tracejada é a meta de ${m.metas.atendidosPorDia} por dia.`}>
            <Grafico serie={m.serie} meta={m.metas.atendidosPorDia} />
          </Painel>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <Painel id="p-avisos" titulo="Avisos" icone="megafone" acao={gerenciar}>
            {avisos.length === 0 ? (
              <p className="text-texto-secundario">Nenhum aviso no momento.</p>
            ) : (
              <ul>
                {avisos.map((a) => (
                  <li key={a.id} className="border-t border-borda py-3 first:border-t-0 first:pt-0 last:pb-0">
                    <strong className="block">{a.titulo}</strong>
                    <span className="block whitespace-pre-wrap break-words text-[13px] text-texto-secundario">{a.texto}</span>
                  </li>
                ))}
              </ul>
            )}
          </Painel>
          <Painel id="p-links" titulo="Links úteis" icone="link" acao={gerenciar}>
            {links.length === 0 ? (
              <p className="text-texto-secundario">Nenhum link cadastrado.</p>
            ) : (
              <ul className="flex flex-col gap-0.5">
                {links.map((l) => (
                  <li key={l.id}>
                    <a
                      href={l.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={l.descricao ?? undefined}
                      className="-mx-2 flex min-h-10 items-center gap-2.5 rounded-campo px-2 font-semibold text-link hover:bg-hover-linha hover:underline"
                    >
                      {l.nome}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </Painel>
        </div>
      </div>
    </div>
  );
}

export default function PaginaInicio({ searchParams }: PageProps<"/atendimento">) {
  return (
    <main>
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Conteudo searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
