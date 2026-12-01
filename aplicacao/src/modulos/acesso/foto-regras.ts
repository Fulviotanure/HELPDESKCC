/**
 * Regras puras da foto de perfil (D-069), sem banco nem servidor: tamanho máximo e o tipo da imagem pelos primeiros
 * bytes. O tipo que o navegador diz (extensão ou content-type) não vale: só o conteúdo. SVG e GIF ficam de fora (SVG
 * pode carregar script; GIF animado não serve de foto).
 */
export const FOTO_MAX_BYTES = 300 * 1024;
export type TipoFoto = "image/jpeg" | "image/png" | "image/webp";

const igual = (b: Uint8Array, inicio: number, esperado: number[]) => esperado.every((v, i) => b[inicio + i] === v);

/** Tipo da imagem pelos bytes iniciais, ou null se não for JPEG, PNG ou WebP. */
export function tipoDaFoto(bytes: Uint8Array): TipoFoto | null {
  if (bytes.length < 12) return null;
  if (igual(bytes, 0, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (igual(bytes, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  // WebP: "RIFF" + 4 bytes de tamanho + "WEBP"
  if (igual(bytes, 0, [0x52, 0x49, 0x46, 0x46]) && igual(bytes, 8, [0x57, 0x45, 0x42, 0x50])) return "image/webp";
  return null;
}

/** Mensagem de erro se a foto não serve; null se serve. */
export function problemaDaFoto(bytes: Uint8Array): string | null {
  if (bytes.length === 0) return "Escolha uma imagem.";
  if (bytes.length > FOTO_MAX_BYTES) return "A foto passa de 300 KB. Escolha uma menor.";
  if (!tipoDaFoto(bytes)) return "Use uma imagem JPEG, PNG ou WebP.";
  return null;
}
