"use server";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { lerDestino } from "@/componentes/chamados/SeletorDestino";
import { type EstadoFormulario, valoresDoFormulario } from "@/componentes/formulario";
import type { StatusChamado } from "@/generated/prisma/enums";
import { executarAcao, texto } from "@/lib/acao";
import { ErroValidacao } from "@/lib/erros";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { deCampoLocal } from "@/modulos/chamados/agendamento";
import type { AcaoResposta } from "@/modulos/chamados/regras";
import {
  abrirChamado,
  adicionarSolicitante,
  agendarRetorno,
  alterarDados,
  alterarStatus,
  assumir,
  editarNotaInterna,
  encaminhar,
  registrarNotaInterna,
  removerSolicitante,
  responder,
} from "@/modulos/chamados/servico";
import { ErroPermissao } from "@/modulos/permissoes/regras";

// Tela do ticket e abertura pelo agente (especificação 02, passo 7). As regras ficam no serviço (servico.ts).

function versao(dados: FormData): number | undefined {
  const v = Number(texto(dados, "versao"));
  return Number.isInteger(v) && v > 0 ? v : undefined;
}

function lerCampos(dados: FormData): Record<string, string> {
  const campos: Record<string, string> = {};
  for (const [chave, valor] of dados.entries()) {
    if (chave.startsWith("campo_") && typeof valor === "string") campos[chave.slice(6)] = valor;
  }
  return campos;
}

export async function acaoAbrirChamado(_e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const autor = await exigirPermissao("chamados.editar");
  const r = await abrirChamado(autor, {
    solicitanteId: texto(dados, "solicitanteId"),
    organizacaoId: texto(dados, "organizacaoId") || null,
    servicoId: texto(dados, "servicoId"),
    urgencia: texto(dados, "urgencia"),
    assunto: texto(dados, "assunto"),
    descricao: String(dados.get("descricao") ?? ""),
    origem: texto(dados, "origem"),
    interno: dados.get("interno") === "on",
    // Sem tags nem observadores na abertura (D-059/D-060): o servidor ignora o que vier no formulário.
    // Outros solicitantes (D-058, D-067): o servidor confere quem pode entrar (cliente da empresa; agente só em ticket interno).
    solicitantesAdicionaisIds: dados.getAll("solicitanteAdicional").filter((v): v is string => typeof v === "string" && v !== ""),
    campos: lerCampos(dados),
  });
  if ("erros" in r) return { erro: "Confira os campos destacados.", erros: r.erros, valores: valoresDoFormulario(dados) };
  refresh(); // atualiza também os contadores do menu (o layout não é refeito no redirecionamento)
  redirect(`/atendimento/tickets/${r.numero}`);
}

export async function acaoResponder(chamadoId: string, _e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const autor = await exigirPermissao("chamados.editar");
  const acao = (texto(dados, "acao") || "RESPONDER") as AcaoResposta;
  const mensagem = String(dados.get("texto") ?? "");
  const html = dados.get("html");
  const conteudo = typeof html === "string" && html ? { html } : mensagem;
  const r = await executarAcao("Resposta registrada.", () => responder(autor, chamadoId, conteudo, acao, versao(dados)));
  return r.erro ? { ...r, valores: { texto: mensagem } } : r;
}

export async function acaoNotaInterna(chamadoId: string, _e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const autor = await exigirPermissao("chamados.editar");
  const nota = String(dados.get("texto") ?? "");
  const html = dados.get("html");
  const conteudo = typeof html === "string" && html ? { html } : nota;
  const r = await executarAcao("Ação interna registrada.", () => registrarNotaInterna(autor, chamadoId, conteudo));
  return r.erro ? { ...r, valores: { texto: nota } } : r;
}

export async function acaoEditarNota(interacaoId: string, _e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const autor = await exigirPermissao("chamados.editar");
  return executarAcao("Nota atualizada.", () => editarNotaInterna(autor, interacaoId, String(dados.get("texto") ?? "")));
}

export async function acaoAssumir(chamadoId: string, versaoAtual: number): Promise<EstadoFormulario> {
  const autor = await exigirPermissao("chamados.editar");
  return executarAcao("Ticket assumido.", () => assumir(autor, chamadoId, versaoAtual));
}

export async function acaoEncaminhar(chamadoId: string, _e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const autor = await exigirPermissao("chamados.editar");
  const destino = lerDestino(texto(dados, "destino"));
  if (!destino) return { erro: "Escolha a fila ou a pessoa." };
  return executarAcao("Ticket encaminhado.", () => encaminhar(autor, chamadoId, destino, versao(dados)));
}

export async function acaoAdicionarSolicitante(chamadoId: string, _e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const autor = await exigirPermissao("chamados.editar");
  const pessoaId = texto(dados, "pessoaId");
  if (!pessoaId) return { erro: "Escolha a pessoa." };
  return executarAcao("Solicitante adicionado.", () => adicionarSolicitante(autor, chamadoId, pessoaId, versao(dados)));
}

export async function acaoRemoverSolicitante(chamadoId: string, _e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const autor = await exigirPermissao("chamados.editar");
  return executarAcao("Solicitante removido.", () => removerSolicitante(autor, chamadoId, texto(dados, "pessoaId"), versao(dados)));
}

export async function acaoAgendarRetorno(chamadoId: string, _e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const autor = await exigirPermissao("chamados.editar");
  const bruto = texto(dados, "quando");
  const quando = bruto ? deCampoLocal(bruto) : null;
  if (bruto && !quando) return { erro: "Data e hora inválidas." };
  return executarAcao(quando ? "Retorno agendado." : "Agendamento retirado.", () => agendarRetorno(autor, chamadoId, quando, versao(dados)));
}

export async function acaoAlterarStatus(chamadoId: string, _e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const autor = await exigirPermissao("chamados.editar");
  return executarAcao("Status alterado.", () =>
    alterarStatus(autor, chamadoId, texto(dados, "status") as StatusChamado, { motivo: texto(dados, "motivo"), versao: versao(dados) }),
  );
}

export async function acaoAlterarDados(chamadoId: string, _e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const autor = await exigirPermissao("chamados.editar");
  try {
    const r = await alterarDados(
      autor,
      chamadoId,
      {
        servicoId: texto(dados, "servicoId") || undefined,
        urgencia: texto(dados, "urgencia") || undefined,
        assunto: texto(dados, "assunto"),
        justificativa: texto(dados, "justificativa") || null,
        // Tags e observadores não são alterados por aqui (D-059/D-060): saíram da tela e os dados ficam como estão.
        campos: lerCampos(dados),
      },
      versao(dados),
    );
    if ("erros" in r) return { erro: "Confira os campos destacados.", erros: r.erros, valores: valoresDoFormulario(dados) };
  } catch (erro) {
    if (erro instanceof ErroValidacao || erro instanceof ErroPermissao) return { erro: erro.message };
    throw erro;
  }
  refresh();
  return { ok: "Dados salvos." };
}
