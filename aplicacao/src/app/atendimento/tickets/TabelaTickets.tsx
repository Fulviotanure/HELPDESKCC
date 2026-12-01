"use client";
import Link from "next/link";
import { type ReactNode, useState } from "react";
import { BarraLote, type OpcoesLote } from "./BarraLote";

/** Larguras do desenho: só o assunto estica; as demais colunas têm tamanho fixo (D-068). */
const LARGURA: Record<string, string> = {
  numero: "w-24",
  status: "w-44",
  responsavel: "w-56",
  agendadoPara: "w-48",
  criadoEm: "w-44",
  atualizadoEm: "w-44",
  aguardandoAgenteDesde: "w-44",
  resolvidoEm: "w-44",
  fechadoEm: "w-44",
  primeiraRespostaEm: "w-44",
};

export interface ColunaTabela {
  chave: string;
  rotulo: string;
  /** Link para ordenar por esta coluna (null = não ordenável). */
  hrefOrdenar: string | null;
  ordem: "asc" | "desc" | null;
}

export interface LinhaTabela {
  id: string;
  numero: number;
  versao: number;
  /** D-050: linha marcada em vermelho (faixa à esquerda e fundo leve). */
  urgente: boolean;
  celulas: ReactNode[];
}

/**
 * Lista de tickets da visão (D-037, D-068): um cartão com a barra de ferramentas em cima, a tabela (colunas na ordem
 * configurada; cabeçalho ordena só neste momento) e o rodapé com a paginação. Caixa de seleção por linha para as ações em
 * lote. Urgentes vêm primeiro (ordenação no servidor) e em vermelho (D-050).
 */
export function TabelaTickets({
  colunas,
  linhas,
  lote,
  barra,
  rodape,
}: {
  colunas: ColunaTabela[];
  linhas: LinhaTabela[];
  lote: OpcoesLote | null;
  barra?: ReactNode;
  rodape?: ReactNode;
}) {
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set());
  const todos = linhas.length > 0 && linhas.every((l) => selecionados.has(l.id));
  const alternar = (id: string) => {
    const novo = new Set(selecionados);
    if (novo.has(id)) novo.delete(id);
    else novo.add(id);
    setSelecionados(novo);
  };

  return (
    <section aria-label="Lista de tickets" className="overflow-hidden rounded-cartao border border-borda bg-superficie shadow-cartao">
      {barra && <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borda px-4 py-3">{barra}</div>}
      {lote && selecionados.size > 0 && <BarraLote ids={[...selecionados]} opcoes={lote} aoTerminar={() => setSelecionados(new Set())} />}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-borda bg-fundo text-xs font-bold uppercase tracking-[0.05em] text-texto-secundario">
            <tr className="h-11">
              {lote && (
                <th className="w-12 px-3">
                  <input
                    type="checkbox"
                    aria-label="Selecionar todos desta página"
                    className="size-[18px] accent-primaria"
                    checked={todos}
                    onChange={() => setSelecionados(todos ? new Set() : new Set(linhas.map((l) => l.id)))}
                  />
                </th>
              )}
              {colunas.map((c) => (
                <th
                  key={c.chave}
                  scope="col"
                  className={`whitespace-nowrap px-3 font-bold ${LARGURA[c.chave] ?? ""}`}
                  aria-sort={c.ordem === "asc" ? "ascending" : c.ordem === "desc" ? "descending" : undefined}
                >
                  {c.hrefOrdenar ? (
                    <Link href={c.hrefOrdenar} className="hover:text-texto">
                      {c.rotulo}
                      {c.ordem && <span aria-hidden="true"> {c.ordem === "asc" ? "▲" : "▼"}</span>}
                    </Link>
                  ) : (
                    c.rotulo
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-borda">
            {linhas.length === 0 && (
              <tr>
                <td colSpan={colunas.length + (lote ? 1 : 0)} className="px-4 py-10 text-center text-texto-secundario">
                  Nenhum ticket nesta visão.
                </td>
              </tr>
            )}
            {linhas.map((l) => (
              <tr
                key={l.id}
                className={`h-[68px] ${selecionados.has(l.id) ? "bg-selecao" : l.urgente ? "bg-urgente-fundo hover:bg-urgente-hover" : "hover:bg-hover-linha"} ${l.urgente ? "shadow-[inset_4px_0_0_var(--color-erro)]" : ""}`}
              >
                {lote && (
                  <td className="px-3">
                    <input
                      type="checkbox"
                      aria-label={`Selecionar ticket #${l.numero}`}
                      className="size-[18px] accent-primaria"
                      checked={selecionados.has(l.id)}
                      onChange={() => alternar(l.id)}
                    />
                  </td>
                )}
                {l.celulas.map((celula, i) => (
                  <td key={colunas[i].chave} className="px-3 py-2.5 align-middle">
                    {celula}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rodape && <div className="border-t border-borda px-4 py-3 text-texto-secundario">{rodape}</div>}
    </section>
  );
}
