import { exigirPermissao } from "@/modulos/acesso/sessao";
import { avisosDeAgendamento } from "@/modulos/chamados/agendamento-leitura";

/** Avisos do sino (D-070): o navegador consulta de tempos em tempos para o ponto vermelho aparecer na hora marcada. */
export async function GET() {
  const pessoa = await exigirPermissao("chamados.ver_todos");
  return Response.json({ itens: await avisosDeAgendamento(pessoa.id) }, { headers: { "cache-control": "no-store" } });
}
