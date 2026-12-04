"use client";
import { useState, useTransition } from "react";
import type { OpcaoFila } from "@/componentes/chamados/SeletorDestino";
import { SeletorFilaAgente } from "@/componentes/chamados/SeletorFilaAgente";
import { SelecaoFlutuante } from "@/componentes/SelecaoFlutuante";
import { acaoLote, type PedidoLote } from "./acoes-lote";

export interface OpcoesLote {
  /** Quem está usando a lista: assumir tickets de outros agentes pede confirmação (D-108). */
  meuId: string;
  filas: OpcaoFila[];
  podeEditar: boolean;
  podeExportar: boolean;
}

const botao = "rounded-campo bg-primaria px-3 py-1.5 text-sm font-semibold text-primaria-texto hover:bg-primaria-hover disabled:opacity-60";

/**
 * Barra de ações em lote (critério 11): assumir, encaminhar, alterar status, exportar CSV. Envia a versão de cada ticket como a
 * lista mostrou (D-107): o que outra pessoa alterou nesse meio-tempo volta nas falhas, e a lista se atualiza.
 */
export function BarraLote({
  ids,
  versoes,
  deOutros,
  opcoes,
  aoTerminar,
}: {
  ids: string[];
  versoes: Record<string, number>;
  /** Selecionados que já têm outro agente: "#número (nome)". Assumir pede confirmação (D-108). */
  deOutros: string[];
  opcoes: OpcoesLote;
  aoTerminar: () => void;
}) {
  const [destino, setDestino] = useState("");
  const [status, setStatus] = useState("");
  const [mensagem, setMensagem] = useState<{ texto: string; erro: boolean } | null>(null);
  const [pendente, iniciar] = useTransition();

  const executar = (pedido: PedidoLote) =>
    iniciar(async () => {
      const r = await acaoLote(ids, pedido, versoes);
      if ("erro" in r) return setMensagem({ texto: r.erro, erro: true });
      const falhas = r.falhas.map((f) => `${f.numero ? `#${f.numero}` : "?"}: ${f.motivo}`).join(" · ");
      setMensagem({ texto: `${r.alterados} alterado(s).${falhas ? ` Não alterados — ${falhas}` : ""}`, erro: r.falhas.length > 0 });
      if (r.falhas.length === 0) aoTerminar();
    });

  return (
    <div className="space-y-2 border-b border-borda bg-selecao px-4 py-3" role="region" aria-label="Ações em lote">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm font-semibold">{ids.length} selecionado(s)</span>
        {opcoes.podeEditar && (
          <>
            <button
              type="button"
              className={botao}
              disabled={pendente}
              onClick={() => {
                const aviso = `Já têm agente: ${deOutros.join(", ")}. Tem certeza de que quer se atribuir a ${deOutros.length > 1 ? "eles" : "ele"}?`;
                if (deOutros.length && !window.confirm(aviso)) return;
                executar({ tipo: "assumir" });
              }}
            >
              Assumir
            </button>
            <span className="flex items-center gap-1">
              <SeletorFilaAgente filas={opcoes.filas} valor={destino} aoEscolher={setDestino} rotulo="Encaminhar para" ocultarRotulo className="w-64" />
              <button type="button" className={botao} disabled={pendente || !destino} onClick={() => executar({ tipo: "encaminhar", destino })}>
                Encaminhar
              </button>
            </span>
            <span className="flex items-center gap-1">
              <SelecaoFlutuante
                rotulo="Novo status"
                ocultarRotulo
                className="w-52"
                placeholder="Alterar status…"
                valor={status}
                aoEscolher={setStatus}
                opcoes={[
                  { valor: "EM_ATENDIMENTO", rotulo: "Em atendimento" },
                  { valor: "AGUARDANDO_CLIENTE", rotulo: "Aguardando cliente" },
                  { valor: "RESOLVIDO", rotulo: "Resolvido" },
                ]}
              />
              <button type="button" className={botao} disabled={pendente || !status} onClick={() => executar({ tipo: "status", status })}>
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
            <button type="submit" className="rounded-campo border border-borda-forte px-3 py-1.5 text-sm font-semibold hover:bg-selecao">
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
