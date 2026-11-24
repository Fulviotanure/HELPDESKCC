import Link from "next/link";
import { SeloStatus, SeloUrgencia } from "@/componentes/chamados/Selos";
import { formatarDataHora, tempoRelativo } from "@/lib/datas";
import type { ItemListaCliente } from "@/modulos/chamados/cliente";

/**
 * Lista de chamados do portal. Cada linha é um link para o chamado; em telas estreitas vira cartão (sem tabela com
 * rolagem lateral). `comSolicitante` mostra quem abriu (visão "Todos da empresa" do gestor).
 */
export function ListaChamados({ itens, comSolicitante = false, vazio }: { itens: ItemListaCliente[]; comSolicitante?: boolean; vazio: string }) {
  if (!itens.length) return <p className="rounded-cartao border border-borda bg-superficie p-4 text-sm text-texto-secundario">{vazio}</p>;
  return (
    <ul className="divide-y divide-borda rounded-cartao border border-borda bg-superficie">
      {itens.map((c) => (
        <li key={c.numero}>
          <Link
            href={`/portal/chamados/${c.numero}`}
            className="grid gap-1 px-4 py-3 hover:bg-selecao md:grid-cols-[5rem_minmax(0,1fr)_9rem_7rem_8rem] md:items-center md:gap-4"
          >
            <span className="text-sm text-texto-secundario">#{c.numero}</span>
            <span className="min-w-0">
              <span className="block truncate font-medium">{c.assunto}</span>
              <span className="block truncate text-xs text-texto-secundario">
                {c.servico ?? "Serviço a definir"}
                {comSolicitante && ` · aberto por ${c.solicitante}`}
              </span>
            </span>
            <span className="flex flex-wrap items-center gap-3 md:contents">
              <span>
                <SeloStatus status={c.codigoStatus} rotulo={c.status} />
              </span>
              <SeloUrgencia urgencia={c.codigoUrgencia} />
              <span className="text-xs text-texto-secundario md:text-right" title={formatarDataHora(c.atualizadoEm)}>
                {tempoRelativo(c.atualizadoEm)}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
