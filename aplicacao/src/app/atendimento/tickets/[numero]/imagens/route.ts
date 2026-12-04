import { ErroValidacao } from "@/lib/erros";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { salvarImagem } from "@/modulos/chamados/imagens";
import { IMAGEM_MAX_BYTES } from "@/modulos/chamados/imagens-regras";

const erro = (mensagem: string, status = 400) => Response.json({ erro: mensagem }, { status });

/**
 * Envio de imagem colada, arrastada ou escolhida na caixa de resposta (D-124). Responde com o endereço e os lados da
 * imagem, que o editor insere na mensagem. Só aceita envio da própria página (mesma origem).
 */
export async function POST(requisicao: Request, contexto: { params: Promise<{ numero: string }> }) {
  const autor = await exigirPermissao("chamados.editar");
  const origem = requisicao.headers.get("origin");
  if (!origem || new URL(origem).host !== requisicao.headers.get("host")) return erro("Envio recusado.", 403);
  // Limite antes de ler o corpo (folga para o envelope do formulário); o serviço confere os bytes de novo.
  if (Number(requisicao.headers.get("content-length") ?? 0) > IMAGEM_MAX_BYTES + 64 * 1024) return erro("A imagem passa de 5 MB. Escolha uma menor.", 413);
  const { numero } = await contexto.params;
  let arquivo: FormDataEntryValue | null;
  try {
    arquivo = (await requisicao.formData()).get("imagem");
  } catch {
    return erro("Envio inválido.");
  }
  if (!(arquivo instanceof File)) return erro("Escolha uma imagem.");
  try {
    return Response.json(await salvarImagem(autor, numero, new Uint8Array(await arquivo.arrayBuffer())));
  } catch (e) {
    if (e instanceof ErroValidacao) return erro(e.message);
    throw e;
  }
}
