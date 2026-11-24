"use client";
import Link from "next/link";
import { type ReactNode, useState } from "react";
import { BarraLote, type OpcoesLote } from "./BarraLote";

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
 * Lista de tickets da visão (D-037): colunas na ordem configurada; cabeçalho ordena só neste momento; caixa de
 * seleção por linha para as ações em lote. Urgentes vêm primeiro (ordenação no servidor) e em vermelho (D-050).
 */
export function TabelaTickets({ colunas, linhas, lote }: { colunas: ColunaTabela[]; linhas: LinhaTabela[]; lote: OpcoesLote | null }) {
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set());
  const todos = linhas.length > 0 && linhas.every((l) => selecionados.has(l.id));
  const alternar = (id: string) => {
    const novo = new Set(selecionados);
    if (novo.has(id)) novo.delete(id);
    else novo.add(id);
    setSelecionados(novo);
  };

  return (
    <>
      {lote && selecionados.size > 0 && (
        <BarraLote ids={[...selecionados]} opcoes={lote} aoTerminar={() => setSelecionados(new Set())} />
      )}
      <div className="overflow-x-auto rounded-cartao border border-borda bg-superficie">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-borda text-texto-secundario">
            <tr>
              {lote && (
                <th className="w-10 px-3 py-3">
                  <input
                    type="checkbox"
                    aria-label="Selecionar todos desta página"
                    className="accent-primaria"
                    checked={todos}
                    onChange={() => setSelecionados(todos ? new Set() : new Set(linhas.map((l) => l.id)))}
                  />
                </th>
              )}
              {colunas.map((c) => (
                <th key={c.chave} scope="col" className="whitespace-nowrap px-3 py-3 font-semibold" aria-sort={c.ordem === "asc" ? "ascending" : c.ordem === "desc" ? "descending" : undefined}>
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
                className={`hover:bg-selecao/60 ${selecionados.has(l.id) ? "bg-selecao" : l.urgente ? "bg-erro/5" : ""} ${l.urgente ? "shadow-[inset_4px_0_0_var(--color-erro)]" : ""}`}
              >
                {lote && (
                  <td className="px-3 py-2">
                    <input type="checkbox" aria-label={`Selecionar ticket #${l.numero}`} className="accent-primaria" checked={selecionados.has(l.id)} onChange={() => alternar(l.id)} />
                  </td>
                )}
                {l.celulas.map((celula, i) => (
                  <td key={colunas[i].chave} className="px-3 py-2 align-middle">
                    {celula}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
