import type { StatusChamado, UrgenciaChamado } from "@/generated/prisma/enums";
import { ROTULO_STATUS, ROTULO_URGENCIA } from "@/modulos/chamados/regras";

/** Selos do chamado com as cores funcionais da identidade visual (seção 4) e o ponto do desenho de Design (D-068). */

const COR_STATUS: Record<StatusChamado, string> = {
  NOVO: "bg-st-novo-bg text-st-novo-fg",
  EM_ATENDIMENTO: "bg-st-atendimento-bg text-st-atendimento-fg",
  AGUARDANDO_CLIENTE: "bg-st-cliente-bg text-st-cliente-fg",
  RESOLVIDO: "bg-st-resolvido-bg text-st-resolvido-fg",
  FECHADO: "bg-st-fechado-bg text-st-fechado-fg",
  CANCELADO: "bg-st-fechado-bg text-st-fechado-fg line-through",
};

/** `rotulo` troca o texto (ex.: rótulo do portal do cliente), mantendo a cor do status. */
export function SeloStatus({ status, rotulo }: { status: StatusChamado; rotulo?: string }) {
  return (
    <span
      className={`inline-flex h-[26px] items-center gap-1.5 whitespace-nowrap rounded-full px-[11px] text-xs font-semibold before:size-1.5 before:rounded-full before:bg-current before:content-[''] ${COR_STATUS[status]}`}
    >
      {rotulo ?? ROTULO_STATUS[status]}
    </span>
  );
}

/** D-050: só o urgente ganha selo (vermelho, com texto para não depender só da cor); Normal não mostra nada. */
export function SeloUrgencia({ urgencia }: { urgencia: UrgenciaChamado }) {
  if (urgencia !== "URGENTE") return null;
  return (
    <span className="inline-block whitespace-nowrap rounded-full bg-erro px-2 py-0.5 text-xs font-semibold text-erro-texto">
      {ROTULO_URGENCIA.URGENTE}
    </span>
  );
}
