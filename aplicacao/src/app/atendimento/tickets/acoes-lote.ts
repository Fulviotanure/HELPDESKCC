"use server";
import { refresh } from "next/cache";
import type { StatusChamado } from "@/generated/prisma/enums";
import { lerDestino } from "@/componentes/chamados/SeletorDestino";
import { ErroValidacao } from "@/lib/erros";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { executarEmLote, type OperacaoLote, type ResultadoLote } from "@/modulos/chamados/lote";
import { STATUS } from "@/modulos/chamados/regras";
import { ErroPermissao } from "@/modulos/permissoes/regras";

export interface PedidoLote {
  tipo: string;
  destino?: string;
  status?: string;
  motivo?: string;
}

/**
 * Ação em lote da lista de tickets (critério 11). A forma do pedido é conferida aqui; as regras, no serviço. `versoes` é a
 * versão de cada ticket como a lista mostrou (D-107): obrigatória, para não alterar o que outra pessoa mudou nesse meio-tempo.
 */
export async function acaoLote(ids: string[], pedido: PedidoLote, versoes: Record<string, number>): Promise<ResultadoLote | { erro: string }> {
  const autor = await exigirPermissao("chamados.editar");
  // Argumentos de server action vêm do navegador: confere a forma antes de usar (auditoria B3).
  if (!pedido || typeof pedido !== "object" || typeof pedido.tipo !== "string") return { erro: "Ação inválida." };
  if (pedido.motivo !== undefined && typeof pedido.motivo !== "string") return { erro: "Motivo inválido." };
  if (!versoes || typeof versoes !== "object") return { erro: "Seleção inválida." };
  let operacao: OperacaoLote;
  if (pedido.tipo === "assumir") operacao = { tipo: "assumir" };
  else if (pedido.tipo === "encaminhar") {
    const destino = lerDestino(String(pedido.destino ?? ""));
    if (!destino) return { erro: "Escolha a fila ou a pessoa." };
    operacao = { tipo: "encaminhar", destino };
  } else if (pedido.tipo === "status" && (STATUS as readonly string[]).includes(String(pedido.status))) {
    operacao = { tipo: "status", status: pedido.status as StatusChamado };
  } else return { erro: "Ação inválida." };

  try {
    const r = await executarEmLote(autor, ids, operacao, versoes);
    refresh();
    return r;
  } catch (erro) {
    if (erro instanceof ErroValidacao || erro instanceof ErroPermissao) return { erro: erro.message };
    throw erro;
  }
}
