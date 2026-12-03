import Link from "next/link";
import { SeloStatus } from "@/componentes/chamados/Selos";
import { formatarDataHora, tempoRelativo } from "@/lib/datas";
import type { ItemListaCliente } from "@/modulos/chamados/cliente";

/**
 * Tabela de chamados do Início do portal, como no desenho Cliente: Nº, Assunto, Situação e Atualizado (e Solicitante para o
 * gestor). Cada linha leva ao chamado. A tabela rola na horizontal em telas estreitas.
 */
export function TabelaChamadosPortal({ itens, comSolicitante }: { itens: ItemListaCliente[]; comSolicitante: boolean }) {
  const colunas = comSolicitante ? "md:grid-cols-[84px_minmax(220px,1fr)_170px_190px_120px]" : "md:grid-cols-[84px_minmax(220px,1fr)_190px_120px]";
  return (
    <div className="overflow-x-auto">
      <div role="table" aria-label="Chamados" className="min-w-[640px]">
        <div role="row" className={`grid min-h-11 grid-cols-[84px_minmax(220px,1fr)_190px_120px] items-center border-b border-borda bg-fundo text-xs font-bold uppercase tracking-[0.05em] text-texto-secundario ${colunas}`}>
          <div role="columnheader" className="px-3.5">Nº</div>
          <div role="columnheader" className="px-3.5">Assunto</div>
          {comSolicitante && <div role="columnheader" className="px-3.5">Solicitante</div>}
          <div role="columnheader" className="px-3.5">Situação</div>
          <div role="columnheader" className="px-3.5">Atualizado</div>
        </div>
        {itens.length === 0 && <p className="px-4 py-8 text-center text-texto-secundario">Nenhum chamado aqui.</p>}
        {itens.map((c) => (
          <Link
            key={c.numero}
            href={`/portal/chamados/${c.numero}`}
            role="row"
            className={`grid min-h-[60px] grid-cols-[84px_minmax(220px,1fr)_190px_120px] items-center border-t border-borda first:border-t-0 hover:bg-hover-linha ${colunas}`}
          >
            <span role="cell" className="px-3.5 font-bold tabular-nums text-link">#{c.numero}</span>
            <span role="cell" className="min-w-0 truncate px-3.5 font-semibold">{c.assunto}</span>
            {comSolicitante && <span role="cell" className="min-w-0 truncate px-3.5">{c.solicitante}</span>}
            <span role="cell" className="px-3.5">
              <SeloStatus status={c.codigoStatus} rotulo={c.status} />
            </span>
            <span role="cell" className="px-3.5 text-texto-secundario" title={formatarDataHora(c.atualizadoEm)}>
              {tempoRelativo(c.atualizadoEm)}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
