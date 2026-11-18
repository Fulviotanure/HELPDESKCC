/**
 * Número do chamado (D-017): inteiro sequencial, exibido como "#N".
 * Chamados migrados mantêm o número do Movidesk; os novos continuam do maior + 1.
 */

/** Formata o número para exibição: 48211 → "#48211". */
export function formatarNumeroChamado(numero: number): string {
  if (!Number.isSafeInteger(numero) || numero < 1) {
    throw new RangeError(`Número de chamado inválido: ${numero}`);
  }
  return `#${numero}`;
}

/**
 * Lê o número digitado em buscas ou citado em assuntos de e-mail.
 * Aceita "48211", "#48211", "Chamado #48211" e "[Chamado #48211]". Retorna null se não houver número válido.
 */
export function lerNumeroChamado(texto: string): number | null {
  const encontrado = texto.trim().match(/^(?:\[?\s*chamado\s*)?#?\s*(\d{1,15})\s*\]?$/i);
  if (!encontrado) return null;
  const numero = Number(encontrado[1]);
  return Number.isSafeInteger(numero) && numero >= 1 ? numero : null;
}

/** Assunto padrão dos e-mails do chamado: "[Chamado #48211] Divergência de saldo". */
export function assuntoEmailChamado(numero: number, assunto: string): string {
  return `[Chamado ${formatarNumeroChamado(numero)}] ${assunto.trim()}`;
}
