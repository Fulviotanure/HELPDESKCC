import "server-only";
import { banco } from "@/lib/banco";
import {
  atingiu,
  diaEmBrasilia,
  inicioDaSemana,
  inicioDoDia,
  inicioDoMes,
  META_PRIMEIRA_RESPOSTA_MIN,
  METAS,
  minutosEntre,
  NOME_FILA_N1,
  prazoPrimeiraResposta,
  satisfacao,
  type Satisfacao,
} from "./metricas-regras";

/**
 * Números do Início do agente (D-080): só os da própria pessoa e o painel da fila Suporte – N1. Sem SLA além da primeira
 * resposta de chamado novo na N1. "Atendido" = chamado distinto em que a pessoa deu ao menos uma resposta pública no período.
 */

export interface MetricasPessoais {
  atendidos: { dia: number; semana: number; mes: number };
  /** Dos atendidos no mês, quantos o cliente avaliou, com CSAT e NPS. */
  satisfacaoMes: Satisfacao;
  csatBateuMeta: boolean | null;
  npsBateuMeta: boolean | null;
  /** Atendidos por dia, do mais antigo ao de hoje (últimos 10 dias). */
  serie: { dia: string; atendidos: number }[];
  metas: typeof METAS;
}

const DIAS_DA_SERIE = 10;

async function atendidosDesde(pessoaId: string, desde: Date): Promise<string[]> {
  const linhas = await banco.interacao.findMany({
    where: { autorId: pessoaId, tipo: "MENSAGEM_PUBLICA", criadoEm: { gte: desde } },
    select: { chamadoId: true },
    distinct: ["chamadoId"],
  });
  return linhas.map((l) => l.chamadoId);
}

export async function metricasDaPessoa(pessoaId: string, agora = new Date()): Promise<MetricasPessoais> {
  const hoje = inicioDoDia(agora);
  const semana = inicioDaSemana(agora);
  const mes = inicioDoMes(agora);
  const inicioSerie = new Date(hoje.getTime() - (DIAS_DA_SERIE - 1) * 86_400_000);

  const [doDia, daSemana, doMes, recentes] = await Promise.all([
    atendidosDesde(pessoaId, hoje),
    atendidosDesde(pessoaId, semana),
    atendidosDesde(pessoaId, mes),
    banco.interacao.findMany({
      where: { autorId: pessoaId, tipo: "MENSAGEM_PUBLICA", criadoEm: { gte: inicioSerie } },
      select: { chamadoId: true, criadoEm: true },
    }),
  ]);

  const avaliados = doMes.length
    ? await banco.chamado.findMany({ where: { id: { in: doMes }, avaliacaoNota: { not: null } }, select: { avaliacaoNota: true } })
    : [];
  const sat = satisfacao(avaliados.map((a) => a.avaliacaoNota as number));

  const porDia = new Map<string, Set<string>>();
  for (const r of recentes) {
    const chave = diaEmBrasilia(r.criadoEm);
    (porDia.get(chave) ?? porDia.set(chave, new Set()).get(chave)!).add(r.chamadoId);
  }
  const serie = Array.from({ length: DIAS_DA_SERIE }, (_, i) => {
    const dia = diaEmBrasilia(new Date(inicioSerie.getTime() + i * 86_400_000 + 3_600_000 * 12));
    return { dia, atendidos: porDia.get(dia)?.size ?? 0 };
  });

  return {
    atendidos: { dia: doDia.length, semana: daSemana.length, mes: doMes.length },
    satisfacaoMes: sat,
    csatBateuMeta: atingiu(sat.csat, METAS.csat),
    npsBateuMeta: atingiu(sat.nps, METAS.nps),
    serie,
    metas: METAS,
  };
}

export interface PainelN1 {
  /** Chamados novos esperando a primeira resposta, o mais antigo primeiro, com os minutos na fila. */
  esperando: { numero: number; assunto: string; empresa: string | null; desde: Date; minutos: number; prazo: "NO_PRAZO" | "FORA_DO_PRAZO" }[];
  hoje: { respondidas: number; noPrazo: number; foraDoPrazo: number; percentualNoPrazo: number | null };
  metaMinutos: number;
}

/** Painel da fila Suporte – N1: quem espera agora e o resumo das primeiras respostas de hoje. */
export async function painelN1(agora = new Date(), limite = 20): Promise<PainelN1> {
  const fila = await banco.equipe.findFirst({ where: { nome: NOME_FILA_N1 }, select: { id: true } });
  if (!fila) return { esperando: [], hoje: { respondidas: 0, noPrazo: 0, foraDoPrazo: 0, percentualNoPrazo: null }, metaMinutos: META_PRIMEIRA_RESPOSTA_MIN };

  const [novos, respondidas] = await Promise.all([
    banco.chamado.findMany({
      where: { equipeId: fila.id, novoNaFilaDesde: { not: null }, interno: false, status: "NOVO" },
      orderBy: { novoNaFilaDesde: "asc" },
      take: limite,
      select: { numero: true, assunto: true, novoNaFilaDesde: true, organizacao: { select: { nomeFantasia: true } } },
    }),
    banco.chamado.findMany({
      where: { equipeId: fila.id, interno: false, primeiraRespostaEm: { gte: inicioDoDia(agora) } },
      select: { criadoEm: true, primeiraRespostaEm: true },
    }),
  ]);

  const esperando = novos.map((c) => {
    const desde = c.novoNaFilaDesde as Date;
    const minutos = minutosEntre(desde, agora);
    return { numero: c.numero, assunto: c.assunto, empresa: c.organizacao?.nomeFantasia ?? null, desde, minutos, prazo: prazoPrimeiraResposta(minutos) };
  });

  let noPrazo = 0;
  for (const c of respondidas) if (prazoPrimeiraResposta(minutosEntre(c.criadoEm, c.primeiraRespostaEm as Date)) === "NO_PRAZO") noPrazo++;
  return {
    esperando,
    hoje: {
      respondidas: respondidas.length,
      noPrazo,
      foraDoPrazo: respondidas.length - noPrazo,
      percentualNoPrazo: respondidas.length ? Math.round((noPrazo / respondidas.length) * 100) : null,
    },
    metaMinutos: META_PRIMEIRA_RESPOSTA_MIN,
  };
}
