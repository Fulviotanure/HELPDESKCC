"use client";
import Image from "@tiptap/extension-image";
import { IMAGEM_MAX_BYTES, IMAGEM_MAX_LADO, IMAGEM_MIN_LARGURA } from "@/modulos/chamados/imagens-regras";

/**
 * Imagem dentro da conversa, no editor (D-124). Bloco próprio com alças nos quatro cantos (mantêm a proporção). Só
 * entra imagem já enviada ao sistema (endereço /atendimento/imagens/...): imagem de outro site colada como HTML é
 * ignorada. O servidor limpa de novo e guarda só endereço, largura e texto alternativo (texto-rico.ts).
 */
export const ImagemDaConversa = Image.extend({
  parseHTML() {
    return [{ tag: 'img[src^="/atendimento/imagens/"]' }];
  },
}).configure({
  inline: false,
  allowBase64: false,
  resize: {
    enabled: true,
    directions: ["top-left", "top-right", "bottom-left", "bottom-right"],
    minWidth: IMAGEM_MIN_LARGURA,
    minHeight: IMAGEM_MIN_LARGURA,
    alwaysPreserveAspectRatio: true,
  },
});

/** Largura com que a imagem entra na mensagem: a natural, sem passar de 640 px (as alças mudam depois). */
export const LARGURA_INICIAL = 640;

const TIPOS_ACEITOS = /^image\//;

export const ehImagem = (arquivo: File) => TIPOS_ACEITOS.test(arquivo.type);

function paraBlob(canvas: HTMLCanvasElement, tipo: string, qualidade?: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, tipo, qualidade));
}

/**
 * Prepara a imagem no navegador: reduz para no máximo 2400 px de lado e regrava (some o que vem junto no arquivo, como
 * localização da foto). PNG continua PNG (prints com texto ficam nítidos); o resto vira WebP. Se passar de 5 MB, tenta
 * WebP; se ainda passar, recusa.
 */
async function prepararImagem(arquivo: File): Promise<Blob> {
  const bitmap = await createImageBitmap(arquivo);
  const escala = Math.min(1, IMAGEM_MAX_LADO / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * escala));
  canvas.height = Math.max(1, Math.round(bitmap.height * escala));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Não foi possível ler essa imagem.");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  let blob = await paraBlob(canvas, arquivo.type === "image/png" ? "image/png" : "image/webp", 0.9);
  if (blob && blob.size > IMAGEM_MAX_BYTES) blob = await paraBlob(canvas, "image/webp", 0.8);
  if (!blob) throw new Error("Não foi possível ler essa imagem.");
  if (blob.size > IMAGEM_MAX_BYTES) throw new Error("A imagem passa de 5 MB mesmo reduzida. Escolha uma menor.");
  return blob;
}

/** Envia a imagem do ticket e devolve o endereço e a largura inicial. Erro vira Error com a mensagem para a tela. */
export async function enviarImagem(numero: number, arquivo: File): Promise<{ src: string; width: number }> {
  let blob: Blob;
  try {
    blob = await prepararImagem(arquivo);
  } catch (e) {
    throw e instanceof Error && e.message.startsWith("A imagem") ? e : new Error("Não foi possível ler essa imagem. Use JPEG, PNG ou WebP.");
  }
  const dados = new FormData();
  dados.set("imagem", new File([blob], blob.type === "image/png" ? "imagem.png" : "imagem.webp", { type: blob.type }));
  const resposta = await fetch(`/atendimento/tickets/${numero}/imagens`, { method: "POST", body: dados });
  const corpo = (await resposta.json().catch(() => null)) as { src?: string; largura?: number; erro?: string } | null;
  if (!resposta.ok || !corpo?.src) throw new Error(corpo?.erro ?? "Não foi possível enviar a imagem. Tente de novo.");
  return { src: corpo.src, width: Math.min(corpo.largura ?? LARGURA_INICIAL, LARGURA_INICIAL) };
}
