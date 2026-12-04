import { exigirPermissao } from "@/modulos/acesso/sessao";
import { lerImagemParaAgente, respostaDaImagem } from "@/modulos/chamados/imagens";

/** Imagem da conversa para o agente (D-124): quem abre qualquer ticket (chamados.ver_todos) a vê. */
export async function GET(_requisicao: Request, contexto: { params: Promise<{ id: string }> }) {
  const autor = await exigirPermissao("chamados.ver_todos");
  const imagem = await lerImagemParaAgente(autor, (await contexto.params).id);
  return imagem ? respostaDaImagem(imagem) : new Response("Não encontrada.", { status: 404 });
}
