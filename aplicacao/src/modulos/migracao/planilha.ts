import { readFileSync } from "node:fs";
import { corrigirCabecalhoMovidesk } from "./campos";
import { lerCsv, registrosCsv } from "./csv";

/** Lê a planilha exportada do Movidesk (UTF-8 ou Windows-1252, o padrão da exportação) em registros por coluna. */
export function lerPlanilhaMovidesk(caminho: string): Record<string, string>[] {
  const bytes = readFileSync(caminho);
  let conteudo: string;
  try {
    conteudo = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    conteudo = new TextDecoder("windows-1252").decode(bytes);
  }
  const [cabecalho, ...linhas] = lerCsv(conteudo);
  if (!cabecalho) return [];
  return registrosCsv([corrigirCabecalhoMovidesk(cabecalho), ...linhas]);
}
