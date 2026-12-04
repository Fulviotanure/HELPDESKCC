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

/**
 * Maior lado aceito, em pixels. O navegador já reduz a foto para 256 px antes de enviar (FormFoto); isto barra quem manda
 * direto um arquivo pequeno em bytes que declara dezenas de milhares de pixels (bomba de descompressão, auditoria da fase 5, B2).
 */
export const FOTO_MAX_LADO = 1024;

const le16 = (b: Uint8Array, i: number) => b[i] | (b[i + 1] << 8);
const be16 = (b: Uint8Array, i: number) => (b[i] << 8) | b[i + 1];
const be32 = (b: Uint8Array, i: number) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;

/** Largura e altura que o cabeçalho da imagem declara (PNG, JPEG e WebP), ou null se não der para ler. Não decodifica nada. */
export function dimensoesDaFoto(bytes: Uint8Array): { largura: number; altura: number } | null {
  const tipo = tipoDaFoto(bytes);
  if (tipo === "image/png") {
    if (bytes.length < 24 || !igual(bytes, 12, [0x49, 0x48, 0x44, 0x52])) return null; // "IHDR"
    return { largura: be32(bytes, 16), altura: be32(bytes, 20) };
  }
  if (tipo === "image/jpeg") {
    let i = 2;
    while (i + 3 < bytes.length) {
      if (bytes[i] !== 0xff) return null;
      const marcador = bytes[i + 1];
      if (marcador === 0xff) {
        i += 1; // byte de enchimento
        continue;
      }
      if (marcador === 0x01 || (marcador >= 0xd0 && marcador <= 0xd9)) {
        i += 2; // marcador sem conteúdo
        continue;
      }
      if (marcador === 0xda) return null; // começou a imagem sem declarar o tamanho
      const quadro = marcador >= 0xc0 && marcador <= 0xcf && marcador !== 0xc4 && marcador !== 0xc8 && marcador !== 0xcc;
      if (quadro) return i + 8 < bytes.length ? { altura: be16(bytes, i + 5), largura: be16(bytes, i + 7) } : null;
      i += 2 + be16(bytes, i + 2);
    }
    return null;
  }
  if (tipo === "image/webp") {
    if (bytes.length < 30) return null;
    const bloco = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
    if (bloco === "VP8 ") {
      if (!igual(bytes, 23, [0x9d, 0x01, 0x2a])) return null;
      return { largura: le16(bytes, 26) & 0x3fff, altura: le16(bytes, 28) & 0x3fff };
    }
    if (bloco === "VP8L") {
      if (bytes[20] !== 0x2f) return null;
      return {
        largura: 1 + (bytes[21] | ((bytes[22] & 0x3f) << 8)),
        altura: 1 + ((bytes[22] >> 6) | (bytes[23] << 2) | ((bytes[24] & 0x0f) << 10)),
      };
    }
    if (bloco === "VP8X") {
      return { largura: 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16)), altura: 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16)) };
    }
  }
  return null;
}

/** Mensagem de erro se a foto não serve; null se serve. */
export function problemaDaFoto(bytes: Uint8Array): string | null {
  if (bytes.length === 0) return "Escolha uma imagem.";
  if (bytes.length > FOTO_MAX_BYTES) return "A foto passa de 300 KB. Escolha uma menor.";
  if (!tipoDaFoto(bytes)) return "Use uma imagem JPEG, PNG ou WebP.";
  // Cabeçalho ilegível não é recusado aqui (um decodificador não teria o que expandir); o que declara tamanho enorme é.
  const lados = dimensoesDaFoto(bytes);
  if (lados && (lados.largura > FOTO_MAX_LADO || lados.altura > FOTO_MAX_LADO)) return `A imagem passa de ${FOTO_MAX_LADO} px de lado. Escolha uma menor.`;
  return null;
}

/**
 * Endereço da foto de perfil (com a versão, para o navegador trocar a imagem na hora). Só agente tem foto servida (lerFoto);
 * para quem não é agente ou não tem foto, null (aparecem as iniciais).
 */
export function enderecoDaFotoDe(pessoa: { id: string; tipo: string | null; foto: { atualizadaEm: Date } | null } | null | undefined): string | null {
  if (!pessoa?.foto || pessoa.tipo !== "AGENTE") return null;
  return `/atendimento/perfil/foto/${pessoa.id}?v=${pessoa.foto.atualizadaEm.getTime()}`;
}
