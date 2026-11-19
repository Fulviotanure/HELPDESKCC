import "server-only";
import type { StatusChamado } from "@/generated/prisma/enums";
import { banco } from "@/lib/banco";
import { formatarDataHora } from "@/lib/datas";
import { ErroValidacao } from "@/lib/erros";
import { type AutorDaAcao, ErroPermissao, garantirPermissao } from "@/modulos/permissoes/regras";
import { ROTULO_ORIGEM, ROTULO_STATUS, ROTULO_URGENCIA } from "./regras";
import { alterarStatus, assumir, type Destino, encaminhar } from "./servico";

/**
 * Ações em lote e exportação CSV (especificação 02, seção 5.4; critérios 11 e 12). Cada chamado passa pelas mesmas
 * regras da ação individual; o resultado diz quantos foram alterados e quais falharam e por quê.
 */

const UUID = /^[0-9a-f-]{36}$/i;
export const LIMITE_LOTE = 100;

export type OperacaoLote =
  | { tipo: "assumir" }
  | { tipo: "encaminhar"; destino: Destino }
  | { tipo: "status"; status: StatusChamado; motivo?: string };

export interface ResultadoLote {
  alterados: number;
  falhas: { numero: number | null; motivo: string }[];
}

function validarIds(ids: unknown): string[] {
  if (!Array.isArray(ids) || ids.length === 0) throw new ErroValidacao("Selecione pelo menos um ticket.");
  if (ids.length > LIMITE_LOTE) throw new ErroValidacao(`No máximo ${LIMITE_LOTE} tickets por vez.`);
  if (!ids.every((id) => typeof id === "string" && UUID.test(id))) throw new ErroValidacao("Seleção inválida.");
  return [...new Set(ids as string[])];
}

export async function executarEmLote(autor: AutorDaAcao, idsBrutos: unknown, operacao: OperacaoLote): Promise<ResultadoLote> {
  garantirPermissao(autor, "chamados.ver_todos"); // auditoria B12
  garantirPermissao(autor, "chamados.editar");
  const ids = validarIds(idsBrutos);
  const numeros = new Map((await banco.chamado.findMany({ where: { id: { in: ids } }, select: { id: true, numero: true } })).map((c) => [c.id, c.numero]));
  const resultado: ResultadoLote = { alterados: 0, falhas: [] };
  for (const id of ids) {
    try {
      if (operacao.tipo === "assumir") await assumir(autor, id);
      else if (operacao.tipo === "encaminhar") await encaminhar(autor, id, operacao.destino);
      else await alterarStatus(autor, id, operacao.status, { motivo: operacao.motivo });
      resultado.alterados++;
    } catch (erro) {
      // Erro inesperado num ticket não derruba o lote nem esconde o que já foi alterado (auditoria B2).
      if (erro instanceof ErroValidacao || erro instanceof ErroPermissao) {
        resultado.falhas.push({ numero: numeros.get(id) ?? null, motivo: erro.message });
      } else {
        console.error("Erro inesperado no lote", id, erro);
        resultado.falhas.push({ numero: numeros.get(id) ?? null, motivo: "Erro interno; tente de novo." });
      }
    }
  }
  return resultado;
}

/** Célula CSV: aspas dobradas e proteção contra fórmula no Excel (=, +, -, @, tab, CR no início). */
export function celulaCsv(valor: unknown): string {
  let t = valor === null || valor === undefined ? "" : String(valor);
  if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
  return `"${t.replace(/"/g, '""')}"`;
}

const CABECALHO = ["Número", "Assunto", "Status", "Urgência", "Origem", "Solicitante", "Empresa", "Fila", "Responsável", "Serviço", "Criado em", "Atualizado em", "Resolvido em", "Fechado em"];

/** CSV dos chamados escolhidos (só campos que o agente já vê na lista; nada de notas). Separador ";" (Excel pt-BR). */
export async function exportarCsv(autor: AutorDaAcao, idsBrutos: unknown): Promise<string> {
  garantirPermissao(autor, "chamados.ver_todos"); // auditoria B12
  garantirPermissao(autor, "chamados.exportar");
  const ids = validarIds(idsBrutos);
  const chamados = await banco.chamado.findMany({
    where: { id: { in: ids } },
    orderBy: { numero: "asc" },
    select: {
      numero: true,
      assunto: true,
      status: true,
      urgencia: true,
      origem: true,
      criadoEm: true,
      atualizadoEm: true,
      resolvidoEm: true,
      fechadoEm: true,
      solicitante: { select: { nome: true } },
      organizacao: { select: { nomeFantasia: true } },
      equipe: { select: { nome: true } },
      responsavel: { select: { nome: true } },
      servico: { select: { nome: true } },
    },
  });
  const linhas = chamados.map((c) =>
    [
      `#${c.numero}`,
      c.assunto,
      ROTULO_STATUS[c.status],
      ROTULO_URGENCIA[c.urgencia],
      ROTULO_ORIGEM[c.origem],
      c.solicitante.nome,
      c.organizacao?.nomeFantasia ?? "",
      c.equipe.nome,
      c.responsavel?.nome ?? "",
      c.servico?.nome ?? "",
      formatarDataHora(c.criadoEm),
      formatarDataHora(c.atualizadoEm),
      c.resolvidoEm ? formatarDataHora(c.resolvidoEm) : "",
      c.fechadoEm ? formatarDataHora(c.fechadoEm) : "",
    ]
      .map(celulaCsv)
      .join(";"),
  );
  // BOM para o Excel reconhecer UTF-8.
  return `﻿${[CABECALHO.map(celulaCsv).join(";"), ...linhas].join("\r\n")}\r\n`;
}
