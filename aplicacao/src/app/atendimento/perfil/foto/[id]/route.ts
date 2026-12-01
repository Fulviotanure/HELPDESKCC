import { exigirArea } from "@/modulos/acesso/sessao";
import { lerFoto } from "@/modulos/acesso/foto";
import { REGEX_UUID } from "@/modulos/chamados/regras";

/**
 * Foto de perfil de um agente (D-069). Só agentes ativos a veem (exigirArea). O tipo vem do que foi gravado depois de
 * conferido pelos bytes, e `nosniff` impede o navegador de reinterpretar o conteúdo.
 */
export async function GET(_requisicao: Request, contexto: { params: Promise<{ id: string }> }) {
  await exigirArea("atendimento");
  const { id } = await contexto.params;
  if (!REGEX_UUID.test(id)) return new Response("Não encontrada.", { status: 404 });
  const foto = await lerFoto(id);
  if (!foto) return new Response("Não encontrada.", { status: 404 });
  return new Response(new Uint8Array(foto.dados), {
    headers: {
      "content-type": foto.tipo,
      "x-content-type-options": "nosniff",
      // Defesa em profundidade: se a foto fosse aberta direto, nada nela executa nem carrega recurso.
      "content-security-policy": "default-src 'none'; sandbox",
      // A versão vai na URL (?v=); trocar a foto troca o endereço.
      "cache-control": "private, max-age=3600",
    },
  });
}
