/** Apoio às buscas com LIKE: escapa curingas digitados pela pessoa. */
export function escaparLike(texto: string): string {
  return texto.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export const ITENS_POR_PAGINA = 25;

export function lerPagina(valor: unknown): number {
  const n = Number(valor);
  return Number.isInteger(n) && n > 0 && n < 100000 ? n : 1;
}
