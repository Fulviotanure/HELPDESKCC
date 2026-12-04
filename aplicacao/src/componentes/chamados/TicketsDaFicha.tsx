import Link from "next/link";
import { Paginacao } from "@/componentes/Paginacao";
import { SeloStatus } from "@/componentes/chamados/Selos";
import { formatarDataHora } from "@/lib/datas";
import { iniciais } from "@/lib/iniciais";
import type { PaginaDeTickets } from "@/modulos/chamados/ficha";
import { FILTROS_TICKETS, type FiltroTickets, ROTULO_FILTRO_TICKETS, VAZIO_DO_FILTRO } from "@/modulos/chamados/ficha-regras";
import { statusAberto } from "@/modulos/chamados/regras";

/**
 * Tickets da pessoa ou da empresa (D-061, D-073): filtro Todos, Abertos e Concluídos (links, com a contagem de cada um),
 * tabela no formato do desenho de Design e paginação. `coluna` diz o que aparece ao lado do assunto: o solicitante
 * (tela da empresa) ou a empresa (tela da pessoa).
 */
export function TicketsDaFicha({
  caminho,
  parametros,
  filtro,
  dados,
  coluna,
  rotulo,
  aba = "tickets",
}: {
  caminho: string;
  /** Itens da URL que continuam ao trocar de filtro ou de página (ex.: a busca de empresa na tela da pessoa). */
  parametros: Record<string, string | undefined>;
  filtro: FiltroTickets;
  dados: PaginaDeTickets;
  coluna: "solicitante" | "empresa";
  rotulo: string;
  /** Aba da ficha em que a lista está (?aba=), mantida ao trocar de filtro ou de página. */
  aba?: string;
}) {
  const base = { ...parametros, aba };
  const href = (f: FiltroTickets) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...base, filtro: f === "todos" ? undefined : f })) if (v) q.set(k, v);
    return `${caminho}?${q.toString()}`;
  };
  return (
    <section className="overflow-hidden rounded-cartao border border-borda bg-superficie shadow-cartao" aria-label={rotulo}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-borda px-4 py-3">
        <h2 className="text-xs font-bold uppercase tracking-[0.07em] text-texto-secundario">{rotulo}</h2>
        <nav aria-label="Filtrar tickets" className="inline-flex max-w-full overflow-x-auto rounded-campo border border-borda-forte">
          {FILTROS_TICKETS.map((f, i) => {
            const atual = f === filtro;
            return (
              <Link
                key={f}
                href={href(f)}
                aria-current={atual ? "true" : undefined}
                className={`inline-flex min-h-10 items-center gap-1.5 px-3 text-sm font-semibold sm:gap-2 sm:px-4 ${i > 0 ? "border-l border-borda-forte" : ""} ${
                  atual ? "bg-primaria text-primaria-texto" : "bg-superficie text-texto hover:bg-hover-linha"
                }`}
              >
                {ROTULO_FILTRO_TICKETS[f]}
                <span className={`inline-flex h-5 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-bold tabular-nums ${atual ? "bg-primaria-texto text-primaria" : "bg-selecao text-link"}`}>
                  {dados.contagens[f]}
                </span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[920px] text-left text-sm">
          <caption className="sr-only">{rotulo}</caption>
          <thead>
            <tr className="bg-fundo text-xs font-bold uppercase tracking-[0.05em] text-texto-secundario">
              <th scope="col" className="w-20 px-4 py-3">Nº</th>
              <th scope="col" className="px-4 py-3">Assunto</th>
              <th scope="col" className="w-40 px-4 py-3">{coluna === "empresa" ? "Empresa" : "Solicitante"}</th>
              <th scope="col" className="w-40 px-4 py-3">Status</th>
              <th scope="col" className="w-44 px-4 py-3">Agente</th>
              <th scope="col" className="w-36 px-4 py-3">Atualizado</th>
            </tr>
          </thead>
          <tbody>
            {dados.itens.map((t) => {
              const urgente = t.urgencia === "URGENTE" && statusAberto(t.status);
              return (
                <tr
                  key={t.id}
                  className={`h-[60px] border-t border-borda ${urgente ? "bg-urgente-fundo shadow-[inset_4px_0_0_var(--color-erro)] hover:bg-urgente-hover" : "hover:bg-hover-linha"}`}
                >
                  <td className="px-4 py-2">
                    <Link href={`/atendimento/tickets/${t.numero}`} className={`font-bold tabular-nums hover:underline ${urgente ? "text-erro" : "text-link"}`}>
                      #{t.numero}
                    </Link>
                    {urgente && <span className="sr-only"> (urgente)</span>}
                  </td>
                  <td className="max-w-0 px-4 py-2">
                    <Link href={`/atendimento/tickets/${t.numero}`} className="block truncate font-semibold hover:text-link hover:underline" title={t.assunto}>
                      {t.assunto}
                    </Link>
                  </td>
                  <td className="px-4 py-2">
                    <span className="block max-w-36 truncate text-texto-secundario" title={coluna === "empresa" ? (t.organizacao?.nomeFantasia ?? undefined) : t.solicitante.nome}>
                      {coluna === "empresa" ? (t.organizacao?.nomeFantasia ?? "Sem empresa") : t.solicitante.nome}
                    </span>
                  </td>
                  <td className="px-4 py-2">
                    <SeloStatus status={t.status} />
                  </td>
                  <td className="px-4 py-2">
                    {t.responsavel ? (
                      <span className="inline-flex items-center gap-2.5">
                        <span aria-hidden="true" className="inline-flex size-[30px] shrink-0 items-center justify-center rounded-full bg-selecao text-[11px] font-bold text-link">
                          {iniciais(t.responsavel.nome)}
                        </span>
                        <span className="max-w-32 truncate">{t.responsavel.nome}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-2.5 text-texto-secundario">
                        <span aria-hidden="true" className="size-[30px] shrink-0 rounded-full border-[1.5px] border-dashed border-borda-forte" />
                        Não assumido
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2 tabular-nums text-texto-secundario">{formatarDataHora(t.atualizadoEm)}</td>
                </tr>
              );
            })}
            {dados.itens.length === 0 && (
              <tr className="border-t border-borda">
                <td colSpan={6} className="px-4 py-8 text-center text-texto-secundario">
                  {VAZIO_DO_FILTRO[filtro]}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="border-t border-borda px-4 py-3">
        <Paginacao
          caminho={caminho}
          parametros={{ ...base, filtro: filtro === "todos" ? undefined : filtro }}
          pagina={dados.pagina}
          paginas={dados.paginas}
          total={dados.total}
          semMargem
        />
      </div>
    </section>
  );
}
