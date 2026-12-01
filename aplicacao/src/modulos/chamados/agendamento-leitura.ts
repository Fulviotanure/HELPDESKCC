import "server-only";
import { banco } from "@/lib/banco";
import { fimDeAmanha } from "./agendamento";
import { STATUS_ABERTOS } from "./visoes/definicoes";

/**
 * Avisos de retorno agendado do sino (D-054, D-070): só do agente responsável pelo ticket, só ticket aberto, de
 * atrasados até o fim de amanhã. Nada de nota interna nem de dado do cliente além do que a lista já mostra ao agente.
 * Calculado na hora de ler: o aviso "na hora marcada" é o ticket passar a constar como agora ou atrasado.
 */
export interface AvisoDeAgendamento {
  numero: number;
  assunto: string;
  empresa: string | null;
  /** Instante do retorno, em ISO. */
  quando: string;
}

/** Até 20 atrasados e até 20 próximos: muitos atrasados não escondem os de hoje e de amanhã (auditoria da fase 5, B8). */
const POR_GRUPO = 20;

export async function avisosDeAgendamento(pessoaId: string, agora: Date = new Date()): Promise<AvisoDeAgendamento[]> {
  const base = { responsavelId: pessoaId, status: { in: [...STATUS_ABERTOS] } };
  const select = { numero: true, assunto: true, agendadoPara: true, organizacao: { select: { nomeFantasia: true } } } as const;
  const ordem = [{ agendadoPara: "asc" }, { numero: "asc" }] as const;
  const [atrasados, proximos] = await Promise.all([
    banco.chamado.findMany({ where: { ...base, agendadoPara: { not: null, lte: agora } }, orderBy: [...ordem], take: POR_GRUPO, select }),
    banco.chamado.findMany({ where: { ...base, agendadoPara: { gt: agora, lte: fimDeAmanha(agora) } }, orderBy: [...ordem], take: POR_GRUPO, select }),
  ]);
  const chamados = [...atrasados, ...proximos];
  return chamados.map((c) => ({
    numero: c.numero,
    assunto: c.assunto,
    empresa: c.organizacao?.nomeFantasia ?? null,
    quando: c.agendadoPara!.toISOString(),
  }));
}

/** Quantos tickets abertos desta pessoa têm retorno marcado (contador do menu e da fila Agendamentos). */
export async function contarAgendamentos(pessoaId: string): Promise<number> {
  return banco.chamado.count({ where: { responsavelId: pessoaId, status: { in: [...STATUS_ABERTOS] }, agendadoPara: { not: null } } });
}
