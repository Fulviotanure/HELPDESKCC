import "server-only";
import { banco } from "@/lib/banco";
import { ErroValidacao } from "@/lib/erros";
import { type AutorDaAcao, garantirPermissao } from "@/modulos/permissoes/regras";
import { clientePodeVer } from "./cliente";
import { conferirImagem, enderecoDaImagem } from "./imagens-regras";
import { REGEX_UUID } from "./regras";

/**
 * Imagens dentro da conversa (D-124). Quem escreve no ticket (chamados.editar) envia; a imagem fica presa ao ticket e
 * o editor põe o endereço dela no HTML da mensagem. Quem vê: o agente que abre qualquer ticket (chamados.ver_todos) e
 * o cliente só quando a imagem está numa mensagem pública de um chamado que ele pode ver (nota interna nunca).
 * Imagem enviada e não usada fica guardada; a limpeza vem depois (D-124).
 */

export async function salvarImagem(autor: AutorDaAcao, numeroBruto: string, bytes: Uint8Array) {
  garantirPermissao(autor, "chamados.editar");
  if (!/^\d{1,9}$/.test(numeroBruto)) throw new ErroValidacao("Ticket não encontrado.");
  const chamado = await banco.chamado.findUnique({ where: { numero: Number(numeroBruto) }, select: { id: true } });
  if (!chamado) throw new ErroValidacao("Ticket não encontrado.");
  const conferida = conferirImagem(bytes);
  if ("erro" in conferida) throw new ErroValidacao(conferida.erro);
  const { id } = await banco.imagemMensagem.create({
    data: { chamadoId: chamado.id, enviadaPorId: autor.id, dados: Buffer.from(bytes), ...conferida },
    select: { id: true },
  });
  return { src: enderecoDaImagem(id), largura: conferida.largura, altura: conferida.altura };
}

type Imagem = { tipo: string; dados: Buffer };

async function ler(id: string): Promise<Imagem | null> {
  const i = await banco.imagemMensagem.findUnique({ where: { id }, select: { tipo: true, dados: true } });
  return i ? { tipo: i.tipo, dados: Buffer.from(i.dados) } : null;
}

export async function lerImagemParaAgente(autor: AutorDaAcao, id: string): Promise<Imagem | null> {
  garantirPermissao(autor, "chamados.ver_todos");
  return REGEX_UUID.test(id) ? ler(id.toLowerCase()) : null;
}

/**
 * Cliente: a imagem precisa aparecer numa mensagem pública de chamado que ele pode ver. Vale também para mensagens
 * trazidas de outro ticket (D-112), que levam o mesmo endereço. Não achou = null (igual a "não existe").
 */
export async function lerImagemParaCliente(clienteId: string, id: string): Promise<Imagem | null> {
  if (!REGEX_UUID.test(id)) return null;
  const endereco = enderecoDaImagem(id.toLowerCase());
  const mensagens = await banco.interacao.findMany({
    where: { tipo: "MENSAGEM_PUBLICA", html: { contains: `src="${endereco}"` } },
    distinct: ["chamadoId"],
    select: { chamadoId: true },
    take: 50,
  });
  for (const m of mensagens) if (await clientePodeVer(clienteId, m.chamadoId)) return ler(id.toLowerCase());
  return null;
}

/** Cabeçalhos da resposta: tipo gravado (conferido pelos bytes), sem reinterpretação e sem executar nada. */
export function respostaDaImagem(imagem: Imagem): Response {
  return new Response(new Uint8Array(imagem.dados), {
    headers: {
      "content-type": imagem.tipo,
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
      // A imagem nunca muda (endereço novo a cada envio).
      "cache-control": "private, max-age=86400, immutable",
    },
  });
}
