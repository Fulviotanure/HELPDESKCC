import { type NivelAgendamento, nivelDoAgendamento, rotuloDoAgendamento } from "@/modulos/chamados/agendamento";

/**
 * Retorno agendado (D-054, D-070) na lista, no ticket e no sino: ponto e texto na cor do nível. O horário vai sempre
 * escrito, então a cor nunca vai sozinha; o atrasado pulsa (menos para quem pediu menos movimento).
 */
const COR: Record<NivelAgendamento, string> = {
  atrasado: "font-semibold text-erro",
  agora: "font-semibold text-aviso",
  hoje: "font-semibold text-info",
  futuro: "font-medium text-texto",
};
const PONTO: Record<NivelAgendamento, string> = {
  atrasado: "bg-erro motion-safe:animate-pulse",
  agora: "bg-aviso",
  hoje: "bg-info",
  futuro: "bg-borda-forte",
};

export function Agendamento({ quando, agora }: { quando: Date; agora: Date }) {
  const nivel = nivelDoAgendamento(quando, agora);
  return (
    <span className={`inline-flex items-center gap-2 whitespace-nowrap tabular-nums ${COR[nivel]}`}>
      <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${PONTO[nivel]}`} />
      <time dateTime={quando.toISOString()}>{rotuloDoAgendamento(quando, agora)}</time>
    </span>
  );
}
