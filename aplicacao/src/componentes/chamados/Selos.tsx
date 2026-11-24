import type { StatusChamado, UrgenciaChamado } from "@/generated/prisma/enums";
import { ROTULO_STATUS, ROTULO_URGENCIA } from "@/modulos/chamados/regras";

/** Selos do chamado com as cores funcionais da identidade visual (seção 4). */

const COR_STATUS: Record<StatusChamado, string> = {
  NOVO: "bg-primaria/15 text-link",
  EM_ATENDIMENTO: "bg-info/15 text-info",
  AGUARDANDO_CLIENTE: "bg-aviso/15 text-aviso",
  RESOLVIDO: "bg-sucesso/15 text-sucesso",
  FECHADO: "bg-neutro/20 text-texto-secundario",
  CANCELADO: "bg-neutro/20 text-texto-secundario line-through",
};

/** `rotulo` troca o texto (ex.: rótulo do portal do cliente), mantendo a cor do status. */
export function SeloStatus({ status, rotulo }: { status: StatusChamado; rotulo?: string }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${COR_STATUS[status]}`}>
      {rotulo ?? ROTULO_STATUS[status]}
    </span>
  );
}

/** D-050: só o urgente ganha selo (vermelho, com texto para não depender só da cor); Normal não mostra nada. */
export function SeloUrgencia({ urgencia }: { urgencia: UrgenciaChamado }) {
  if (urgencia !== "URGENTE") return null;
  return (
    <span className="inline-block whitespace-nowrap rounded-full bg-erro px-2 py-0.5 text-xs font-semibold text-primaria-texto">
      {ROTULO_URGENCIA.URGENTE}
    </span>
  );
}
