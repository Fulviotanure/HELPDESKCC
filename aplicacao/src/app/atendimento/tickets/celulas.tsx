import Link from "next/link";
import type { ReactNode } from "react";
import { Agendamento } from "@/componentes/chamados/Agendamento";
import { SeloStatus } from "@/componentes/chamados/Selos";
import { formatarDataHora, tempoRelativo } from "@/lib/datas";
import { iniciais } from "@/lib/iniciais";
import { ROTULO_ORIGEM } from "@/modulos/chamados/regras";
import type { ChaveColuna } from "@/modulos/chamados/visoes/definicoes";
import type { LinhaLista } from "@/modulos/chamados/visoes/consulta";

/** Células da lista de tickets (D-068), usadas na lista de Tickets e na página Agendamentos (D-081). */

function Data({ d, relativa, agora }: { d: Date | null; relativa?: boolean; agora: Date }) {
  if (!d) return <span className="text-texto-secundario">—</span>;
  return (
    <time dateTime={d.toISOString()} title={formatarDataHora(d)} className="whitespace-nowrap tabular-nums">
      {relativa ? tempoRelativo(d, agora) : formatarDataHora(d)}
    </time>
  );
}

/** Agente do ticket (D-068): círculo com as iniciais e o nome; sem agente, círculo tracejado e "Não assumido". */
function Agente({ nome }: { nome: string | null }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      {nome ? (
        <span aria-hidden="true" className="inline-flex size-[30px] shrink-0 items-center justify-center rounded-full bg-selecao text-[11px] font-bold text-link">
          {iniciais(nome)}
        </span>
      ) : (
        <span aria-hidden="true" className="inline-flex size-[30px] shrink-0 rounded-full border-[1.5px] border-dashed border-borda-forte" />
      )}
      <span className={`truncate ${nome ? "font-medium" : "text-texto-secundario"}`}>{nome ?? "Não assumido"}</span>
    </span>
  );
}

export function celula(coluna: ChaveColuna, c: LinhaLista, agora: Date, comMeta: boolean): ReactNode {
  const href = `/atendimento/tickets/${c.numero}`;
  switch (coluna) {
    case "numero":
      return (
        <Link href={href} className={`whitespace-nowrap font-bold tabular-nums hover:underline ${c.urgencia === "URGENTE" ? "text-erro" : "text-link"}`}>
          #{c.numero}
          {c.urgencia === "URGENTE" && <span className="sr-only"> (urgente)</span>}
        </Link>
      );
    case "assunto":
      return (
        <div className="min-w-0 max-w-md">
          <Link href={href} className="block truncate font-semibold hover:text-link hover:underline" title={c.assunto}>
            {c.interno && <span className="mr-1 rounded bg-selecao px-1 text-xs">interno</span>}
            {c.aguardandoAgenteDesde && <span className="mr-1.5 inline-block size-2 rounded-full bg-aviso" title="Aguardando resposta do agente" />}
            {c.assunto}
          </Link>
          {comMeta && (
            <span className="mt-0.5 block truncate text-[13px] text-texto-secundario">
              {c.organizacao?.nomeFantasia ?? "Sem empresa"} · {c.solicitante.nome}
            </span>
          )}
        </div>
      );
    case "status":
      return <SeloStatus status={c.status} />;
    case "agendadoPara":
      return c.agendadoPara ? <Agendamento quando={c.agendadoPara} agora={agora} /> : <span className="text-texto-secundario">—</span>;
    case "solicitante":
      return c.solicitante.nome;
    case "organizacao":
      return c.organizacao?.nomeFantasia ?? "—";
    case "responsavel":
      return <Agente nome={c.responsavel?.nome ?? null} />;
    case "equipe":
      return c.equipe.nome;
    case "servico":
      return c.servico?.nome ?? <span className="text-texto-secundario">a definir</span>;
    case "tipo":
      return "Requisição";
    case "origem":
      return ROTULO_ORIGEM[c.origem];
    case "tags":
      return c.tags.map((t) => t.tag.nome).join(", ") || "—";
    case "atualizadoEm":
      return <Data d={c.atualizadoEm} relativa agora={agora} />;
    case "aguardandoAgenteDesde":
      return <Data d={c.aguardandoAgenteDesde} relativa agora={agora} />;
    case "criadoEm":
    case "primeiraRespostaEm":
    case "resolvidoEm":
    case "fechadoEm":
      return <Data d={c[coluna]} agora={agora} />;
  }
}
