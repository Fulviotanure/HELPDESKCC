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
  /** Satisfação por período (dia, semana e mês), sobre os chamados atendidos em cada um. */
  satisfacao: { dia: Satisfacao; semana: Satisfacao; mes: Satisfacao };
  csatBateuMeta: boolean | null;
  npsBateuMeta: boolean | null;
  /** Atendidos por dia no mês corrente inteiro, do dia 1 ao último; os dias depois de hoje vêm com `futuro`. */
  serie: { dia: string; atendidos: number; futuro: boolean }[];
  metas: typeof METAS;
}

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

  const [doDia, daSemana, doMes, recentes] = await Promise.all([
    atendidosDesde(pessoaId, hoje),
    atendidosDesde(pessoaId, semana),
    atendidosDesde(pessoaId, mes),
    banco.interacao.findMany({
      where: { autorId: pessoaId, tipo: "MENSAGEM_PUBLICA", criadoEm: { gte: mes } },
      select: { chamadoId: true, criadoEm: true },
    }),
  ]);

  const avaliados = doMes.length
    ? await banco.chamado.findMany({ where: { id: { in: doMes }, avaliacaoNota: { not: null } }, select: { id: true, avaliacaoNota: true } })
    : [];
  const notasDe = (ids: string[]) => {
    const dentro = new Set(ids);
    return avaliados.filter((a) => dentro.has(a.id)).map((a) => a.avaliacaoNota as number);
  };
  const sat = satisfacao(notasDe(doMes));

  const porDia = new Map<string, Set<string>>();
  for (const r of recentes) {
    const chave = diaEmBrasilia(r.criadoEm);
    (porDia.get(chave) ?? porDia.set(chave, new Set()).get(chave)!).add(r.chamadoId);
  }
  const diaDeHoje = diaEmBrasilia(agora);
  const [ano, mesNum] = diaDeHoje.split("-").map(Number);
  const diasNoMes = new Date(Date.UTC(ano, mesNum, 0)).getUTCDate();
  const serie = Array.from({ length: diasNoMes }, (_, i) => {
    const dia = `${diaDeHoje.slice(0, 8)}${String(i + 1).padStart(2, "0")}`;
    return { dia, atendidos: porDia.get(dia)?.size ?? 0, futuro: dia > diaDeHoje };
  });

  return {
    atendidos: { dia: doDia.length, semana: daSemana.length, mes: doMes.length },
    satisfacaoMes: sat,
    satisfacao: { dia: satisfacao(notasDe(doDia)), semana: satisfacao(notasDe(daSemana)), mes: sat },
    csatBateuMeta: atingiu(sat.csat, METAS.csat),
    npsBateuMeta: atingiu(sat.nps, METAS.nps),
    serie,
    metas: METAS,
  };
}

export interface PainelN1 {
  /** Chamados novos esperando a primeira resposta, o mais antigo primeiro, com os minutos na fila. */
  esperando: { numero: number; assunto: string; empresa: string | null; desde: Date; minutos: number; prazo: "NO_PRAZO" | "FORA_DO_PRAZO" }[];
  /**
   * Primeiras respostas de hoje. Fora do prazo soma as respondidas depois de 7 min e os que ainda esperam na fila há mais de
   * 7 min (já estouraram, mesmo sem resposta); `esperandoAtrasados` é essa segunda parte.
   */
  hoje: { respondidas: number; noPrazo: number; foraDoPrazo: number; esperandoAtrasados: number; percentualNoPrazo: number | null };
  metaMinutos: number;
}

/**
 * Painel da fila Suporte – N1: quem espera agora e o resumo das primeiras respostas de hoje. Por padrão o mais antigo
 * primeiro; com `recentes`, os que entraram por último na fila, do mais novo ao mais antigo (Início do agente).
 */
export async function painelN1(agora = new Date(), limite = 20, recentes = false): Promise<PainelN1> {
  const fila = await banco.equipe.findFirst({ where: { nome: NOME_FILA_N1 }, select: { id: true } });
  if (!fila) return { esperando: [], hoje: { respondidas: 0, noPrazo: 0, foraDoPrazo: 0, esperandoAtrasados: 0, percentualNoPrazo: null }, metaMinutos: META_PRIMEIRA_RESPOSTA_MIN };

  const naFila = { equipeId: fila.id, novoNaFilaDesde: { not: null }, interno: false, status: "NOVO" } as const;
  const [novos, respondidas, esperandoAtrasados] = await Promise.all([
    banco.chamado.findMany({
      where: naFila,
      // Desempate pelo número: chamados que entram no mesmo instante ficam sempre na mesma ordem.
      orderBy: [{ novoNaFilaDesde: recentes ? "desc" : "asc" }, { numero: recentes ? "desc" : "asc" }],
      take: limite,
      select: { numero: true, assunto: true, novoNaFilaDesde: true, organizacao: { select: { nomeFantasia: true } } },
    }),
    banco.chamado.findMany({
      where: { equipeId: fila.id, interno: false, primeiraRespostaEm: { gte: inicioDoDia(agora) } },
      select: { criadoEm: true, primeiraRespostaEm: true },
    }),
    // Mais de 7 min na fila sem resposta (o mesmo corte de prazoPrimeiraResposta, que conta minutos inteiros).
    banco.chamado.count({ where: { ...naFila, novoNaFilaDesde: { lt: new Date(agora.getTime() - (META_PRIMEIRA_RESPOSTA_MIN + 1) * 60_000 + 1) } } }),
  ]);

  const esperando = novos.map((c) => {
    const desde = c.novoNaFilaDesde as Date;
    const minutos = minutosEntre(desde, agora);
    return { numero: c.numero, assunto: c.assunto, empresa: c.organizacao?.nomeFantasia ?? null, desde, minutos, prazo: prazoPrimeiraResposta(minutos) };
  });

  let noPrazo = 0;
  for (const c of respondidas) if (prazoPrimeiraResposta(minutosEntre(c.criadoEm, c.primeiraRespostaEm as Date)) === "NO_PRAZO") noPrazo++;
  const foraDoPrazo = respondidas.length - noPrazo + esperandoAtrasados;
  const total = noPrazo + foraDoPrazo;
  return {
    esperando,
    hoje: {
      respondidas: respondidas.length,
      noPrazo,
      foraDoPrazo,
      esperandoAtrasados,
      percentualNoPrazo: total ? Math.round((noPrazo / total) * 100) : null,
    },
    metaMinutos: META_PRIMEIRA_RESPOSTA_MIN,
  };
}
