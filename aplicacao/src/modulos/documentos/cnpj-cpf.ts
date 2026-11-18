/**
 * Validação de CNPJ e CPF. Guardamos sem pontuação, em maiúsculas.
 * CNPJ aceita o formato numérico e o alfanumérico (IN RFB 2.229/2024, emitido desde julho de 2026):
 * 12 posições com letras ou dígitos + 2 dígitos verificadores; cada caractere vale (código ASCII − 48).
 */

const PESOS_DV1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const PESOS_DV2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

/** Remove pontuação e espaços e passa para maiúsculas. Não valida. */
export function normalizarDocumento(texto: string): string {
  return texto.replace(/[\s.\-/]/g, "").toUpperCase();
}

function digitoVerificadorCnpj(base: string, pesos: number[]): number {
  let soma = 0;
  for (let i = 0; i < pesos.length; i++) soma += (base.charCodeAt(i) - 48) * pesos[i];
  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
}

export function cnpjValido(texto: string): boolean {
  const cnpj = normalizarDocumento(texto);
  if (!/^[0-9A-Z]{12}[0-9]{2}$/.test(cnpj)) return false;
  if (/^(.)\1{13}$/.test(cnpj)) return false;
  const dv1 = digitoVerificadorCnpj(cnpj.slice(0, 12), PESOS_DV1);
  const dv2 = digitoVerificadorCnpj(cnpj.slice(0, 12) + dv1, PESOS_DV2);
  return cnpj.endsWith(`${dv1}${dv2}`);
}

export function cpfValido(texto: string): boolean {
  const cpf = normalizarDocumento(texto);
  if (!/^[0-9]{11}$/.test(cpf)) return false;
  if (/^(\d)\1{10}$/.test(cpf)) return false;
  const calcular = (tamanho: number) => {
    let soma = 0;
    for (let i = 0; i < tamanho; i++) soma += Number(cpf[i]) * (tamanho + 1 - i);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return calcular(9) === Number(cpf[9]) && calcular(10) === Number(cpf[10]);
}

/** CNPJ (14) ou CPF (11) válido, já normalizado; null se inválido. */
export function documentoValido(texto: string): string | null {
  const doc = normalizarDocumento(texto);
  if (doc.length === 14 && cnpjValido(doc)) return doc;
  if (doc.length === 11 && cpfValido(doc)) return doc;
  return null;
}

export function formatarDocumento(doc: string): string {
  if (doc.length === 14) return `${doc.slice(0, 2)}.${doc.slice(2, 5)}.${doc.slice(5, 8)}/${doc.slice(8, 12)}-${doc.slice(12)}`;
  if (doc.length === 11) return `${doc.slice(0, 3)}.${doc.slice(3, 6)}.${doc.slice(6, 9)}-${doc.slice(9)}`;
  return doc;
}

/** Gera um CNPJ numérico válido a partir de 12 dígitos base (usado só em dados fictícios e testes). */
export function completarCnpj(base12: string): string {
  const dv1 = digitoVerificadorCnpj(base12, PESOS_DV1);
  const dv2 = digitoVerificadorCnpj(base12 + dv1, PESOS_DV2);
  return `${base12}${dv1}${dv2}`;
}
