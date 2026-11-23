/**
 * Conversões de campos da planilha "Exportação de Pessoas" do Movidesk (D-045). Puro.
 */

/** No Movidesk os nomes usam hífen ("Suporte - N1"); aqui, travessão ("Suporte – N1"). Corrige erros conhecidos. */
const CORRECOES: Record<string, string> = { "Supore – N2": "Suporte – N2" };

export function nomeLocal(nomeMovidesk: string): string {
  const nome = nomeMovidesk.trim().replace(/\s+-\s+/g, " – ").replace(/\s+/g, " ");
  return CORRECOES[nome] ?? nome;
}

/** Valores separados por vírgula ("Agente, Cliente"). */
export function lista(valor: string | undefined): string[] {
  return (valor ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

export function texto(valor: string | undefined, maximo: number): string | null {
  const t = (valor ?? "").trim().replace(/\s+/g, " ");
  return t ? t.slice(0, maximo) : null;
}

export function simNao(valor: string | undefined): boolean | null {
  const v = (valor ?? "").trim().toLowerCase();
  if (v === "sim") return true;
  if (v === "não" || v === "nao") return false;
  return null;
}

/** Primeiro e-mail do campo, minúsculo; "" se não houver. */
export function primeiroEmail(valor: string | undefined): string {
  return (valor ?? "").split(/[,;\s]+/).find(Boolean)?.toLowerCase() ?? "";
}

/** null = padrão America/Sao_Paulo. */
export function fusoLocal(valor: string | undefined): string | null {
  const fuso = (valor ?? "").trim();
  if (!fuso || fuso === "Brazil/East") return null;
  return /^[A-Za-z_]+\/[A-Za-z_]+$/.test(fuso) ? fuso : null;
}

/**
 * Na exportação, os valores dos campos personalizados vêm em colunas chamadas "CustomField", na mesma ordem dos
 * rótulos que aparecem depois delas no cabeçalho ("DB:", "Layout EXP_1:"...). Troca cada "CustomField" pelo seu
 * rótulo (sem os dois-pontos). Cabeçalho sem esse padrão volta igual.
 */
export function corrigirCabecalhoMovidesk(cabecalho: string[]): string[] {
  const nomes = cabecalho.map((n) => n.trim());
  const posicoes = nomes.flatMap((n, i) => (n === "CustomField" ? [i] : []));
  if (!posicoes.length) return nomes;
  const rotulos = nomes.slice(posicoes[posicoes.length - 1] + 1).filter((n) => n.endsWith(":"));
  if (rotulos.length !== posicoes.length) return nomes;
  const corrigido = [...nomes];
  posicoes.forEach((p, i) => (corrigido[p] = rotulos[i].slice(0, -1).trim()));
  return corrigido;
}
