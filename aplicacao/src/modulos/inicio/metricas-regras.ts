/**
 * Regras puras das métricas do Início do agente (D-080). Tempo em minutos corridos (proposta da D-080, sem horário de
 * atendimento enquanto as feriados da Q-05 não existem) e períodos no horário de Brasília (UTC−3, sem horário de verão).
 */

/** Meta da primeira resposta de chamado novo na fila Suporte – N1 (D-080). */
export const META_PRIMEIRA_RESPOSTA_MIN = 7;
export const NOME_FILA_N1 = "Suporte – N1";

/** Metas do Início (D-080; 20 atendidos por dia a pedido do usuário em 03/12/2026). Editáveis em Configurações numa fase futura. */
export const METAS = { atendidosPorDia: 20, csat: 95, nps: 85 } as const;

const MS_MINUTO = 60_000;
const MS_DIA = 86_400_000;
const FUSO_MS = -3 * 3_600_000;

/** Minutos inteiros decorridos entre dois instantes (nunca negativo). */
export function minutosEntre(inicio: Date, fim: Date): number {
  return Math.max(0, Math.floor((fim.getTime() - inicio.getTime()) / MS_MINUTO));
}

export type PrazoPrimeiraResposta = "NO_PRAZO" | "FORA_DO_PRAZO";

/** Até 7 minutos (inclusive) está no prazo; acima disso, fora. */
export function prazoPrimeiraResposta(minutos: number): PrazoPrimeiraResposta {
  return minutos <= META_PRIMEIRA_RESPOSTA_MIN ? "NO_PRAZO" : "FORA_DO_PRAZO";
}

/** "7 min", "1 h 05 min". */
export function formatarMinutos(minutos: number): string {
  if (minutos < 60) return `${minutos} min`;
  const h = Math.floor(minutos / 60);
  return `${h} h ${String(minutos % 60).padStart(2, "0")} min`;
}

/** Meia-noite de Brasília do dia de `instante`, como instante UTC. */
export function inicioDoDia(instante: Date): Date {
  const local = instante.getTime() + FUSO_MS;
  return new Date(Math.floor(local / MS_DIA) * MS_DIA - FUSO_MS);
}

/** Segunda-feira, 00:00 de Brasília, da semana de `instante`. */
export function inicioDaSemana(instante: Date): Date {
  const dia = inicioDoDia(instante);
  const diaDaSemana = new Date(dia.getTime() + FUSO_MS).getUTCDay(); // 0 = domingo
  return new Date(dia.getTime() - ((diaDaSemana + 6) % 7) * MS_DIA);
}

/** Dia 1, 00:00 de Brasília, do mês de `instante`. */
export function inicioDoMes(instante: Date): Date {
  const local = new Date(instante.getTime() + FUSO_MS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - FUSO_MS);
}

/** Data "AAAA-MM-DD" de Brasília. */
export function diaEmBrasilia(instante: Date): string {
  return new Date(instante.getTime() + FUSO_MS).toISOString().slice(0, 10);
}

export interface Satisfacao {
  avaliados: number;
  /** % de avaliações com nota de 7 a 10; null sem avaliações. */
  csat: number | null;
  /** % de notas 9 e 10 menos % de notas 0 a 6; null sem avaliações. */
  nps: number | null;
}

export function satisfacao(notas: readonly number[]): Satisfacao {
  const n = notas.length;
  if (n === 0) return { avaliados: 0, csat: null, nps: null };
  const pct = (qtd: number) => (qtd / n) * 100;
  const csat = pct(notas.filter((x) => x >= 7).length);
  const nps = pct(notas.filter((x) => x >= 9).length) - pct(notas.filter((x) => x <= 6).length);
  return { avaliados: n, csat: Math.round(csat), nps: Math.round(nps) };
}

export function atingiu(valor: number | null, meta: number): boolean | null {
  return valor === null ? null : valor >= meta;
}
