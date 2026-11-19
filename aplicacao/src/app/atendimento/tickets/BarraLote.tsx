"use client";
import { useState, useTransition } from "react";
import { type OpcaoFila, SeletorDestino } from "@/componentes/chamados/SeletorDestino";
import { acaoLote, type PedidoLote } from "./acoes-lote";

export interface OpcoesLote {
  filas: OpcaoFila[];
  podeEditar: boolean;
  podeExportar: boolean;
}

const campo = "rounded-campo border border-borda bg-superficie px-2 py-1.5 text-sm";
const botao = "rounded-campo bg-primaria px-3 py-1.5 text-sm font-semibold text-primaria-texto hover:bg-primaria-hover disabled:opacity-60";

/** Barra de ações em lote (critério 11): assumir, encaminhar, alterar status, exportar CSV. */
export function BarraLote({ ids, opcoes, aoTerminar }: { ids: string[]; opcoes: OpcoesLote; aoTerminar: () => void }) {
  const [destino, setDestino] = useState("");
  const [status, setStatus] = useState("");
  const [motivo, setMotivo] = useState("");
  const [mensagem, setMensagem] = useState<{ texto: string; erro: boolean } | null>(null);
  const [pendente, iniciar] = useTransition();

  const executar = (pedido: PedidoLote) =>
    iniciar(async () => {
      const r = await acaoLote(ids, pedido);
      if ("erro" in r) return setMensagem({ texto: r.erro, erro: true });
      const falhas = r.falhas.map((f) => `${f.numero ? `#${f.numero}` : "?"}: ${f.motivo}`).join(" · ");
      setMensagem({ texto: `${r.alterados} alterado(s).${falhas ? ` Não alterados — ${falhas}` : ""}`, erro: r.falhas.length > 0 });
      if (r.falhas.length === 0) aoTerminar();
    });

  return (
    <div className="mb-3 space-y-2 rounded-cartao border border-borda bg-superficie p-3" role="region" aria-label="Ações em lote">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm font-semibold">{ids.length} selecionado(s)</span>
        {opcoes.podeEditar && (
          <>
            <button type="button" className={botao} disabled={pendente} onClick={() => executar({ tipo: "assumir" })}>
              Assumir
            </button>
            <span className="flex items-center gap-1">
              <SeletorDestino filas={opcoes.filas} value={destino} onChange={(e) => setDestino(e.currentTarget.value)} className={`${campo} max-w-64`} aria-label="Encaminhar para" />
              <button type="button" className={botao} disabled={pendente || !destino} onClick={() => executar({ tipo: "encaminhar", destino })}>
                Encaminhar
              </button>
            </span>
            <span className="flex items-center gap-1">
              <select value={status} onChange={(e) => setStatus(e.currentTarget.value)} className={campo} aria-label="Novo status">
                <option value="">Alterar status…</option>
                <option value="EM_ATENDIMENTO">Em atendimento</option>
                <option value="AGUARDANDO_CLIENTE">Aguardando cliente</option>
                <option value="RESOLVIDO">Resolvido</option>
                <option value="CANCELADO">Cancelado</option>
              </select>
              {status === "CANCELADO" && (
                <input value={motivo} onChange={(e) => setMotivo(e.currentTarget.value)} placeholder="Motivo do cancelamento" className={`${campo} w-56`} />
              )}
              <button type="button" className={botao} disabled={pendente || !status} onClick={() => executar({ tipo: "status", status, motivo })}>
                Aplicar
              </button>
            </span>
          </>
        )}
        {opcoes.podeExportar && (
          <form method="post" action="/atendimento/tickets/exportar">
            {ids.map((id) => (
              <input key={id} type="hidden" name="id" value={id} />
            ))}
            <button type="submit" className="rounded-campo border border-borda px-3 py-1.5 text-sm font-semibold hover:bg-selecao">
              Exportar CSV
            </button>
          </form>
        )}
      </div>
      {mensagem && (
        <p role="status" className={`text-sm ${mensagem.erro ? "text-erro" : "text-sucesso"}`}>
          {mensagem.texto}
        </p>
      )}
    </div>
  );
}
