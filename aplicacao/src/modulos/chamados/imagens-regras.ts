/**
 * Regras puras das imagens dentro da conversa (D-124), sem banco nem servidor. O tipo e os lados saem dos bytes (as
 * mesmas leituras da foto de perfil, D-069); o que o navegador diz não vale. O HTML da mensagem guarda só o endereço
 * da imagem e a largura escolhida nas alças (nada de estilo); a altura acompanha a proporção ao exibir.
 */
import { dimensoesDaFoto, tipoDaFoto, type TipoFoto } from "@/modulos/acesso/foto-regras";

export const IMAGEM_MAX_BYTES = 5 * 1024 * 1024;
export const IMAGEM_MAX_LADO = 2400;
/** Menor largura que as alças deixam escolher (abaixo disso a imagem some no meio do texto). */
export const IMAGEM_MIN_LARGURA = 16;

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
/** Único endereço aceito numa imagem gravada: a rota do atendimento. No portal ele é trocado pela rota do portal. */
export const REGEX_SRC_IMAGEM = new RegExp(`^/atendimento/imagens/(${UUID})$`, "i");

export const enderecoDaImagem = (id: string) => `/atendimento/imagens/${id}`;
export const enderecoDaImagemNoPortal = (id: string) => `/portal/imagens/${id}`;

/** Id da imagem a partir do endereço gravado, ou null se não for uma imagem nossa. */
export function idDaImagem(src: string | undefined): string | null {
  const m = REGEX_SRC_IMAGEM.exec((src ?? "").trim());
  return m ? m[1].toLowerCase() : null;
}

/** Largura válida (número inteiro de 16 a 2400 px, sem unidade) ou null. Qualquer outra coisa é descartada. */
export function larguraValida(valor: string | undefined): number | null {
  const v = (valor ?? "").trim();
  if (!/^\d{1,4}$/.test(v)) return null;
  const n = Number(v);
  return n >= IMAGEM_MIN_LARGURA && n <= IMAGEM_MAX_LADO ? n : null;
}

export type ImagemConferida = { tipo: TipoFoto; largura: number; altura: number };

/** Confere a imagem enviada: devolve tipo e lados, ou a mensagem de erro. */
export function conferirImagem(bytes: Uint8Array): ImagemConferida | { erro: string } {
  if (bytes.length === 0) return { erro: "Escolha uma imagem." };
  if (bytes.length > IMAGEM_MAX_BYTES) return { erro: "A imagem passa de 5 MB. Escolha uma menor." };
  const tipo = tipoDaFoto(bytes);
  if (!tipo) return { erro: "Use uma imagem JPEG, PNG ou WebP." };
  // Diferente da foto de perfil, aqui os lados são gravados: cabeçalho ilegível é recusado.
  const lados = dimensoesDaFoto(bytes);
  if (!lados || lados.largura < 1 || lados.altura < 1) return { erro: "Não foi possível ler essa imagem." };
  if (lados.largura > IMAGEM_MAX_LADO || lados.altura > IMAGEM_MAX_LADO) return { erro: `A imagem passa de ${IMAGEM_MAX_LADO} px de lado. Escolha uma menor.` };
  return { tipo, ...lados };
}
