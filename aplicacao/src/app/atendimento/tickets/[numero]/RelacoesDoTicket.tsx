"use client";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { formatarDataHora } from "@/lib/datas";
import type { OpcaoFila } from "@/componentes/chamados/SeletorDestino";
import { SeletorFilaAgente } from "@/componentes/chamados/SeletorFilaAgente";
import { SeloStatus } from "@/componentes/chamados/Selos";
import { type EstadoFormulario, MensagemEstado } from "@/componentes/formulario";
import type { StatusChamado } from "@/generated/prisma/enums";

type Acao = (estado: EstadoFormulario, dados: FormData) => Promise<EstadoFormulario>;

export interface TicketRelacionado {
  id: string;
  numero: number;
  assunto: string;
  status: StatusChamado;
}

/** Interação do ticket que pode ir para o novo (mensagem pública ou ação interna). */
export interface ItemParaLevar {
  id: string;
  tipo: "MENSAGEM_PUBLICA" | "NOTA_INTERNA";
  autor: string;
  resumo: string;
  criadoEm: Date;
}

const caixa = "block w-full rounded-campo border border-borda-forte bg-superficie px-3 py-1.5 text-sm";
const botao = "rounded-campo bg-primaria px-3 py-1.5 text-sm font-semibold text-primaria-texto hover:bg-primaria-hover disabled:opacity-60";
const itemMenu = "block w-full rounded-campo px-3 py-1.5 text-left text-sm hover:bg-selecao";

const OPCOES_DE_COPIA = [
  { valor: "todas", rotulo: "Todas" },
  { valor: "primeira", rotulo: "Só a primeira" },
  { valor: "ultima", rotulo: "Só a última" },
  { valor: "selecionar", rotulo: "Selecionar" },
  { valor: "nenhuma", rotulo: "Nenhuma" },
] as const;

/**
 * Janela "Criar novo" (D-115), aberta por cima do ticket, que continua ao fundo: assunto (o do ticket, editável) e as
 * interações a levar. Ao confirmar, o servidor abre o ticket já ligado a este; a janela mostra o número e o link.
 */
function JanelaCriar({
  papel,
  numero,
  assunto,
  itens,
  filas,
  destinoAtual,
  rotuloDestino,
  acaoCriar,
  aoFechar,
}: {
  papel: "pai" | "filho";
  numero: number;
  assunto: string;
  itens: ItemParaLevar[];
  filas: OpcaoFila[];
  destinoAtual: string;
  rotuloDestino: string;
  acaoCriar: Acao;
  aoFechar: () => void;
}) {
  const janela = useRef<HTMLDialogElement>(null);
  const [escolha, setEscolha] = useState<string>("todas");
  const [destino, setDestino] = useState(destinoAtual);
  const [estado, enviar, pendente] = useActionState(acaoCriar, {});
  const criado = estado.ok ? estado.valores?.numero : undefined;

  useEffect(() => {
    janela.current?.showModal();
  }, []);

  return (
    <dialog
      ref={janela}
      onClose={aoFechar}
      aria-labelledby="titulo-criar-relacionado"
      className="m-auto w-[min(40rem,calc(100vw-2rem))] rounded-cartao border border-borda bg-superficie p-0 text-texto shadow-cartao backdrop:bg-texto/40"
    >
      <div className="border-b border-borda px-5 py-4">
        <h2 id="titulo-criar-relacionado" className="text-base font-semibold">
          Novo ticket {papel} do #{numero}
        </h2>
        <p className="mt-0.5 text-xs text-texto-secundario">Mesmos solicitante, empresa, serviço, urgência e descrição deste ticket. Fica na fila e com o agente abaixo.</p>
      </div>
      {criado ? (
        <div className="space-y-4 px-5 py-4">
          <MensagemEstado estado={estado} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => janela.current?.close()} className="rounded-campo border border-borda-forte px-3 py-1.5 text-sm font-semibold hover:bg-selecao">
              Ficar neste ticket
            </button>
            <Link href={`/atendimento/tickets/${criado}`} className={botao}>
              Abrir o #{criado}
            </Link>
          </div>
        </div>
      ) : (
        <form action={enviar} className="space-y-4 px-5 py-4">
          <input type="hidden" name="papel" value={papel} />
          <MensagemEstado estado={estado} />
          <label className="block text-sm font-semibold">
            Assunto
            <input name="assunto" defaultValue={assunto} minLength={10} maxLength={150} required className={`${caixa} mt-1 font-normal`} />
          </label>
          {/* Sem filas carregadas (quem não edita), o campo fica de fora e o servidor mantém fila e agente deste ticket. */}
          {filas.length > 0 && <SeletorFilaAgente filas={filas} valor={destino} aoEscolher={setDestino} name="destino" rotuloAtual={rotuloDestino} />}
          <fieldset>
            <legend className="text-sm font-semibold">Interações a levar para o novo ticket</legend>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
              {OPCOES_DE_COPIA.map((o) => (
                <label key={o.valor} className="flex items-center gap-2 text-sm">
                  <input type="radio" name="escolha" value={o.valor} checked={escolha === o.valor} onChange={() => setEscolha(o.valor)} className="accent-primaria" />
                  {o.rotulo}
                </label>
              ))}
            </div>
            {itens.length === 0 && <p className="mt-2 text-xs text-texto-secundario">Este ticket ainda não tem mensagens nem ações internas: só a descrição vai junto.</p>}
            {escolha === "selecionar" && itens.length > 0 && (
              <ul className="mt-3 max-h-72 space-y-1 overflow-y-auto rounded-campo border border-borda p-2">
                {itens.map((i) => (
                  <li key={i.id}>
                    <label className="flex items-start gap-2 rounded-campo p-1.5 text-sm hover:bg-selecao">
                      <input type="checkbox" name="interacao" value={i.id} className="mt-1 accent-primaria" />
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-baseline gap-x-2 text-xs text-texto-secundario">
                          <strong className="text-texto">{i.autor}</strong>
                          <span className={i.tipo === "NOTA_INTERNA" ? "font-semibold text-nota-texto" : ""}>{i.tipo === "NOTA_INTERNA" ? "ação interna" : "mensagem pública"}</span>
                          <time dateTime={new Date(i.criadoEm).toISOString()}>{formatarDataHora(new Date(i.criadoEm))}</time>
                        </span>
                        <span className="block break-words">{i.resumo || "—"}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-xs text-texto-secundario">As interações levadas mantêm autor, texto e data, com a marca “copiada do #{numero}”.</p>
          </fieldset>
          <div className="flex justify-end gap-2 border-t border-borda pt-4">
            <button type="button" onClick={() => janela.current?.close()} className="rounded-campo border border-borda-forte px-3 py-1.5 text-sm font-semibold hover:bg-selecao">
              Cancelar
            </button>
            <button type="submit" disabled={pendente} className={botao}>
              {pendente ? "Criando…" : `Criar ticket ${papel}`}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}

/**
 * Menu "Opções ⋮" do ticket (D-112): Ticket pai e Ticket filho, cada um com "Criar novo" (janela por cima do ticket para
 * escolher o que levar, D-115) e "Relacionar a um já existente" (pelo número). Quem já tem pai não ganha outro sem
 * desvincular antes. As regras (ciclo, um pai só) ficam no servidor.
 */
export function MenuOpcoes({
  numero,
  assunto,
  versao,
  temPai,
  itens,
  filas,
  destinoAtual,
  rotuloDestino,
  acaoRelacionar,
  acaoCriar,
}: {
  numero: number;
  assunto: string;
  versao: number;
  temPai: boolean;
  itens: ItemParaLevar[];
  /** Filas e agentes para a seleção única da janela (D-118). */
  filas: OpcaoFila[];
  /** Fila e agente deste ticket, no formato de lerDestino: o novo começa neles. */
  destinoAtual: string;
  rotuloDestino: string;
  acaoRelacionar: Acao;
  acaoCriar: Acao;
}) {
  const [aberto, setAberto] = useState(false);
  const [criar, setCriar] = useState<"pai" | "filho" | null>(null);
  const [relacionar, setRelacionar] = useState<"pai" | "filho" | null>(null);
  // Ligação feita: fecha o menu (a página já foi atualizada pelo servidor).
  const [estado, enviar, pendente] = useActionState(async (anterior: EstadoFormulario, dados: FormData) => {
    const r = await acaoRelacionar(anterior, dados);
    if (r.ok) {
      setAberto(false);
      setRelacionar(null);
    }
    return r;
  }, {});
  const raiz = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => {
      if (raiz.current && !raiz.current.contains(e.target as Node)) setAberto(false);
    };
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("mousedown", fora);
      document.removeEventListener("keydown", tecla);
    };
  }, [aberto]);

  const grupo = (papel: "pai" | "filho", titulo: string, bloqueado: boolean) => (
    <div className="py-1">
      <p className="px-3 pb-1 pt-1.5 text-xs font-bold uppercase tracking-[0.06em] text-texto-secundario">{titulo}</p>
      {bloqueado ? (
        <p className="px-3 py-1.5 text-xs text-texto-secundario">Este ticket já tem pai. Desvincule-o no bloco “Tickets relacionados” para escolher outro.</p>
      ) : (
        <>
          <button
            type="button"
            className={itemMenu}
            onClick={() => {
              setAberto(false);
              setCriar(papel);
            }}
          >
            Criar novo
          </button>
          <button type="button" className={itemMenu} aria-expanded={relacionar === papel} onClick={() => setRelacionar(relacionar === papel ? null : papel)}>
            Relacionar a um já existente
          </button>
          {relacionar === papel && (
            <form action={enviar} className="flex gap-2 px-3 py-1.5">
              <input type="hidden" name="versao" value={versao} />
              <input type="hidden" name="papel" value={papel} />
              <input
                name="numero"
                required
                inputMode="numeric"
                pattern="#?\d{1,9}"
                placeholder="Nº do ticket"
                aria-label={papel === "pai" ? "Número do ticket pai" : "Número do ticket filho"}
                className={`${caixa} min-w-0 flex-1`}
                autoFocus
              />
              <button type="submit" disabled={pendente} className={`${botao} shrink-0`}>
                Relacionar
              </button>
            </form>
          )}
        </>
      )}
    </div>
  );

  return (
    <div ref={raiz} className="relative">
      {criar && <JanelaCriar
          key={criar}
          papel={criar}
          numero={numero}
          assunto={assunto}
          itens={itens}
          filas={filas}
          destinoAtual={destinoAtual}
          rotuloDestino={rotuloDestino}
          acaoCriar={acaoCriar}
          aoFechar={() => setCriar(null)}
        />}
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={aberto}
        onClick={() => setAberto(!aberto)}
        className="rounded-campo border border-borda-forte bg-superficie px-3 py-1 text-xs font-bold uppercase tracking-[0.06em] hover:bg-selecao"
      >
        Opções ⋮
      </button>
      {aberto && (
        <div className="absolute right-0 z-30 mt-1 w-80 divide-y divide-borda rounded-cartao border border-borda bg-superficie p-1 shadow-cartao" role="menu" aria-label="Opções do ticket">
          {grupo("pai", "Ticket pai", temPai)}
          {grupo("filho", "Ticket filho", false)}
          {estado.erro && (
            <div className="p-2">
              <MensagemEstado estado={estado} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function LinhaRelacionado({ t, rotulo, versao, desvincular, ocupado }: { t: TicketRelacionado; rotulo: string; versao: number; desvincular?: (d: FormData) => void; ocupado: boolean }) {
  return (
    <li className="flex items-center justify-between gap-2 text-sm">
      <Link href={`/atendimento/tickets/${t.numero}`} className="min-w-0 hover:text-primaria">
        <span className="block truncate font-medium">
          #{t.numero} · {t.assunto}
        </span>
        <span className="mt-0.5 flex items-center gap-2 text-xs text-texto-secundario">
          {rotulo} <SeloStatus status={t.status} />
        </span>
      </Link>
      {desvincular && (
        <form action={desvincular}>
          <input type="hidden" name="versao" value={versao} />
          <input type="hidden" name="outroId" value={t.id} />
          <button
            type="submit"
            disabled={ocupado}
            aria-label={`Desvincular o ticket #${t.numero}`}
            className="shrink-0 rounded-campo border border-erro px-2 py-1 text-xs font-semibold text-erro hover:bg-selecao disabled:opacity-60"
          >
            Desvincular
          </button>
        </form>
      )}
    </li>
  );
}

/** Bloco "Tickets relacionados" (D-112): o pai e os filhos diretos, cada um com link e, para quem edita, "Desvincular". */
export function BlocoRelacoes({
  pai,
  filhos,
  versao,
  acaoDesvincular,
}: {
  pai: TicketRelacionado | null;
  filhos: TicketRelacionado[];
  versao: number;
  /** Sem a ação (quem não edita), só a lista. */
  acaoDesvincular?: Acao;
}) {
  const [estado, enviar, pendente] = useActionState(acaoDesvincular ?? (async () => ({})), {});
  const desvincular = acaoDesvincular ? enviar : undefined;
  return (
    <div className="space-y-3">
      <MensagemEstado estado={estado} />
      <ul className="space-y-2.5">
        {pai && <LinhaRelacionado t={pai} rotulo="pai" versao={versao} desvincular={desvincular} ocupado={pendente} />}
        {filhos.map((f) => (
          <LinhaRelacionado key={f.id} t={f} rotulo="filho" versao={versao} desvincular={desvincular} ocupado={pendente} />
        ))}
      </ul>
    </div>
  );
}
