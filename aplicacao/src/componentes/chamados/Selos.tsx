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

const COR_URGENCIA: Record<UrgenciaChamado, string> = {
  URGENTE: "bg-erro",
  ALTA: "bg-laranja",
  MEDIA: "bg-info",
  BAIXA: "bg-neutro",
};

/** Faixa colorida + rótulo (o rótulo garante leitura sem depender só da cor). */
export function SeloUrgencia({ urgencia }: { urgencia: UrgenciaChamado }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium">
      <span aria-hidden="true" className={`inline-block h-4 w-1.5 rounded-full ${COR_URGENCIA[urgencia]}`} />
      {ROTULO_URGENCIA[urgencia]}
    </span>
  );
}
