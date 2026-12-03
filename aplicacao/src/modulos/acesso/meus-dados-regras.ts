/**
 * Regras puras de "Meus dados" (D-077): nome com iniciais maiúsculas, limites do nome e o endereço da foto do Google.
 * Sem banco, para testar sem servidor.
 */

export const NOME_MIN = 2;
export const NOME_MAX = 120;

/** Partículas que ficam em minúscula no meio do nome ("Maria da Silva", "João dos Santos e Souza"). */
const PARTICULAS = new Set(["da", "das", "de", "di", "do", "dos", "du", "e"]);

function capitalizar(parte: string): string {
  // Hífen e apóstrofo começam outra parte: "Ana-Clara", "D'Ávila".
  return parte.replace(/(^|[-'’])(\p{L})/gu, (_t, sep: string, letra: string) => sep + letra.toLocaleUpperCase("pt-BR"));
}

/** "FULVIO DE SOUZA" / "fulvio de souza" → "Fulvio de Souza". Espaços repetidos viram um. */
export function formatarNome(bruto: string): string {
  const palavras = bruto.trim().split(/\s+/).filter(Boolean);
  return palavras
    .map((p, i) => {
      const minuscula = p.toLocaleLowerCase("pt-BR");
      return i > 0 && PARTICULAS.has(minuscula) ? minuscula : capitalizar(minuscula);
    })
    .join(" ");
}

/** Problema do nome digitado, ou null. */
export function problemaDoNome(nome: string): string | null {
  const limpo = nome.trim().replace(/\s+/g, " ");
  if (limpo.length < NOME_MIN) return "Informe o nome completo.";
  if (limpo.length > NOME_MAX) return `O nome pode ter até ${NOME_MAX} caracteres.`;
  if (/[\p{Cc}<>]/u.test(limpo)) return "O nome tem caracteres inválidos.";
  return null;
}

/**
 * Endereço da foto do Google pronto para baixar em 256 px, ou null se não for do Google. Só *.googleusercontent.com por
 * HTTPS: o servidor baixa esse endereço, então nenhum outro destino é aceito.
 */
export function enderecoFotoGoogle(bruto: unknown): string | null {
  if (typeof bruto !== "string") return null;
  let url: URL;
  try {
    url = new URL(bruto);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || !(url.hostname === "googleusercontent.com" || url.hostname.endsWith(".googleusercontent.com"))) return null;
  if (url.username || url.password || url.port) return null;
  // O Google entrega "...=s96-c"; pede a mesma foto em 256 px (cabe no limite de 300 KB e 1024 px).
  url.pathname = /=s\d+(-c)?$/.test(url.pathname) ? url.pathname.replace(/=s\d+(-c)?$/, "=s256-c") : `${url.pathname}=s256-c`;
  return url.toString();
}
