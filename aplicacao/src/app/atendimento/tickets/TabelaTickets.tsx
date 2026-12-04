"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type MouseEvent, type ReactNode, useState } from "react";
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
  /** Agente atual (para confirmar antes de assumir o ticket de outro, D-108). */
  responsavel?: { id: string; nome: string } | null;
  /** D-050: linha marcada em vermelho (faixa à esquerda e fundo leve). */
  urgente: boolean;
  /** Tela do ticket: clicar em qualquer ponto da linha abre (o link do assunto continua para teclado e leitor de tela). */
  href: string;
  celulas: ReactNode[];
}

/** Clique que pertence a um controle da linha (caixa de seleção, link, botão) ou que só seleciona texto: não abre o ticket. */
function cliqueDeControle(e: MouseEvent<HTMLElement>): boolean {
  if ((e.target as HTMLElement).closest("a, button, input, select, textarea, label")) return true;
  return Boolean(window.getSelection()?.toString());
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
  vazio = "Nenhum ticket nesta visão.",
}: {
  colunas: ColunaTabela[];
  linhas: LinhaTabela[];
  lote: OpcoesLote | null;
  barra?: ReactNode;
  rodape?: ReactNode;
  vazio?: string;
}) {
  const router = useRouter();
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set());
  const abrir = (e: MouseEvent<HTMLElement>, href: string) => {
    if (cliqueDeControle(e)) return;
    // Ctrl/⌘ ou botão do meio: nova aba, como num link comum.
    if (e.ctrlKey || e.metaKey || e.button === 1) window.open(href, "_blank", "noopener");
    else router.push(href);
  };
  const todos = linhas.length > 0 && linhas.every((l) => selecionados.has(l.id));
  // Só as marcadas que ainda estão na lista, com a versão que ela mostra (D-107).
  const marcadas = linhas.filter((l) => selecionados.has(l.id));
  const alternar = (id: string) => {
    const novo = new Set(selecionados);
    if (novo.has(id)) novo.delete(id);
    else novo.add(id);
    setSelecionados(novo);
  };

  return (
    <section aria-label="Lista de tickets" className="overflow-hidden rounded-cartao border border-borda bg-superficie shadow-cartao">
      {barra && <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borda px-4 py-3">{barra}</div>}
      {lote && marcadas.length > 0 && (
        <BarraLote
          ids={marcadas.map((l) => l.id)}
          versoes={Object.fromEntries(marcadas.map((l) => [l.id, l.versao]))}
          deOutros={marcadas.filter((l) => l.responsavel && l.responsavel.id !== lote.meuId).map((l) => `#${l.numero} (${l.responsavel?.nome})`)}
          opcoes={lote}
          aoTerminar={() => setSelecionados(new Set())}
        />
      )}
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
                  {vazio}
                </td>
              </tr>
            )}
            {linhas.map((l) => (
              <tr
                key={l.id}
                onClick={(e) => abrir(e, l.href)}
                onAuxClick={(e) => e.button === 1 && abrir(e, l.href)}
                className={`h-[68px] cursor-pointer ${selecionados.has(l.id) ? "bg-selecao" : l.urgente ? "bg-urgente-fundo hover:bg-urgente-hover" : "hover:bg-hover-linha"} ${l.urgente ? "shadow-[inset_4px_0_0_var(--color-erro)]" : ""}`}
              >
                {lote && (
                  // A célula da caixa de seleção seleciona (não abre o ticket), mesmo clicando ao redor da caixa.
                  <td
                    className="px-3"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (e.target === e.currentTarget) alternar(l.id);
                    }}
                  >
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
