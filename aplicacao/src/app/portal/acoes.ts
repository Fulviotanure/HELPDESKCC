"use server";
import { redirect } from "next/navigation";
import { type EstadoFormulario, valoresDoFormulario } from "@/componentes/formulario";
import { executarAcao, texto } from "@/lib/acao";
import { exigirPortal } from "@/modulos/acesso/sessao";
import { refresh } from "next/cache";
import { escolherVisaoDoPortal } from "@/modulos/chamados/cliente";
import { presencaDoCliente } from "@/modulos/chamados/presenca";
import { abrirChamadoPeloCliente, aprovarSolucao, recusarSolucao, registrarMensagemDoCliente } from "@/modulos/chamados/servico";

// Ações do portal do cliente (especificação 03, seção 4). A posse e as regras ficam no serviço (D-012, D-047):
// o id do chamado vem da tela, mas o servidor confere de novo quem pode o quê.

export async function acaoResponderCliente(chamadoId: string, _e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const cliente = await exigirPortal();
  const mensagem = String(dados.get("texto") ?? "");
  const r = await executarAcao("Mensagem enviada.", () => registrarMensagemDoCliente(cliente.id, chamadoId, mensagem));
  return r.erro ? { ...r, valores: { texto: mensagem } } : r;
}

export async function acaoAprovarSolucao(chamadoId: string, _e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const cliente = await exigirPortal();
  const nota = String(dados.get("nota") ?? "");
  const comentario = String(dados.get("comentario") ?? "");
  const r = await executarAcao("Obrigado pela avaliação! O chamado foi encerrado.", () => aprovarSolucao(cliente.id, chamadoId, nota, comentario));
  return r.erro ? { ...r, valores: { nota, comentario } } : r;
}

export async function acaoRecusarSolucao(chamadoId: string, _e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const cliente = await exigirPortal();
  const comentario = String(dados.get("comentario") ?? "");
  const r = await executarAcao("Recebemos seu retorno. O chamado voltou para atendimento.", () => recusarSolucao(cliente.id, chamadoId, comentario));
  return r.erro ? { ...r, valores: { comentario } } : r;
}

/** Abertura pelo portal: só lê os campos que o cliente pode mandar; o resto o serviço define (seção 4.1). */
export async function acaoAbrirChamadoCliente(_e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const cliente = await exigirPortal();
  const campos: Record<string, string> = {};
  for (const [chave, valor] of dados.entries()) {
    if (chave.startsWith("campo_") && typeof valor === "string") campos[chave.slice(6)] = valor;
  }
  const r = await abrirChamadoPeloCliente(cliente.id, {
    organizacaoId: texto(dados, "organizacaoId") || null,
    servicoId: texto(dados, "servicoId"),
    assunto: texto(dados, "assunto"),
    descricao: String(dados.get("descricao") ?? ""),
    campos,
  });
  if ("erros" in r) return { erro: "Confira os campos destacados.", erros: r.erros, valores: valoresDoFormulario(dados) };
  redirect(`/portal/chamados/${r.numero}?aberto=1`);
}

/** Seletor Gestor/Solicitante da faixa superior (D-087). O servidor confere que a pessoa é gestora de empresa. */
export async function acaoEscolherVisaoPortal(comoSolicitante: boolean): Promise<void> {
  const cliente = await exigirPortal();
  await escolherVisaoDoPortal(cliente.id, comoSolicitante);
  refresh();
}

/** O portal avisa que o cliente está vendo o chamado (D-132). Não devolve nada: o cliente não sabe quem mais está vendo. */
export async function acaoPresencaCliente(chamadoId: string): Promise<void> {
  const cliente = await exigirPortal();
  await presencaDoCliente(cliente.id, chamadoId).catch(() => {});
}
