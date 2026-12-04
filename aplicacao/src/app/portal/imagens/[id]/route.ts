import { exigirPortal } from "@/modulos/acesso/sessao";
import { lerImagemParaCliente, respostaDaImagem } from "@/modulos/chamados/imagens";

/** Imagem da conversa no portal (D-124): só se estiver numa mensagem pública de chamado que a pessoa pode ver. */
export async function GET(_requisicao: Request, contexto: { params: Promise<{ id: string }> }) {
  const cliente = await exigirPortal();
  const imagem = await lerImagemParaCliente(cliente.id, (await contexto.params).id);
  return imagem ? respostaDaImagem(imagem) : new Response("Não encontrada.", { status: 404 });
}
