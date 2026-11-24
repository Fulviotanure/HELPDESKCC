"use server";
import type { EstadoFormulario } from "@/componentes/formulario";
import { executarAcao } from "@/lib/acao";
import { exigirArea } from "@/modulos/acesso/sessao";
import { aprovarSolucao, recusarSolucao, registrarMensagemDoCliente } from "@/modulos/chamados/servico";

// Ações do portal do cliente (especificação 03, seção 4). A posse e as regras ficam no serviço (D-012, D-047):
// o id do chamado vem da tela, mas o servidor confere de novo quem pode o quê.

export async function acaoResponderCliente(chamadoId: string, _e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const cliente = await exigirArea("portal");
  const mensagem = String(dados.get("texto") ?? "");
  const r = await executarAcao("Mensagem enviada.", () => registrarMensagemDoCliente(cliente.id, chamadoId, mensagem));
  return r.erro ? { ...r, valores: { texto: mensagem } } : r;
}

export async function acaoAprovarSolucao(chamadoId: string): Promise<EstadoFormulario> {
  const cliente = await exigirArea("portal");
  return executarAcao("Obrigado! O chamado foi encerrado.", () => aprovarSolucao(cliente.id, chamadoId));
}

export async function acaoRecusarSolucao(chamadoId: string, _e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const cliente = await exigirArea("portal");
  const comentario = String(dados.get("comentario") ?? "");
  const r = await executarAcao("Recebemos seu retorno. O chamado voltou para atendimento.", () => recusarSolucao(cliente.id, chamadoId, comentario));
  return r.erro ? { ...r, valores: { comentario } } : r;
}
