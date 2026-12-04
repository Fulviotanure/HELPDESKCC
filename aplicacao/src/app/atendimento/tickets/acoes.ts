"use server";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { lerDestino } from "@/componentes/chamados/SeletorDestino";
import { type EstadoFormulario, valoresDoFormulario } from "@/componentes/formulario";
import { executarAcao, texto } from "@/lib/acao";
import { ErroValidacao } from "@/lib/erros";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { deCampoLocal } from "@/modulos/chamados/agendamento";
import { type PessoaVendo, presencaDoAgente } from "@/modulos/chamados/presenca";
import type { AcaoResposta } from "@/modulos/chamados/regras";
import {
  abrirChamado,
  adicionarFilho,
  adicionarSolicitante,
  alterarVisibilidade,
  agendarRetorno,
  alterarDados,
  assumir,
  criarRelacionado,
  definirPai,
  desvincular,
  type EscolhaDeInteracoes,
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

/** D-112: interações escolhidas na janela "Criar novo" (todas, primeira, última, nenhuma ou as marcadas). */
function lerEscolha(dados: FormData): EscolhaDeInteracoes {
  const opcao = texto(dados, "escolha");
  return opcao === "todas" || opcao === "primeira" || opcao === "ultima" || opcao === "nenhuma"
    ? opcao
    : { ids: dados.getAll("interacao").filter((v): v is string => typeof v === "string" && v !== "") };
}

export async function acaoAbrirChamado(_e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const autor = await exigirPermissao("chamados.editar");
  // D-119: só assunto e descrição; "agente" = o próprio agente é o solicitante (interno); "cliente" = empresa e cliente dela.
  const modo = texto(dados, "modo");
  const voltar = (erros: Record<string, string>) => ({ erro: "Confira os campos destacados.", erros, valores: valoresDoFormulario(dados) });
  if (modo !== "agente" && modo !== "cliente") return voltar({ modo: "Escolha se abre como agente ou para um cliente." });
  if (modo === "cliente" && !texto(dados, "organizacaoId")) return voltar({ organizacaoId: "Escolha a empresa." });
  if (modo === "cliente" && !texto(dados, "solicitanteId")) return voltar({ solicitanteId: "Escolha o cliente." });
  const r = await abrirChamado(autor, {
    paraMim: modo === "agente",
    solicitanteId: modo === "cliente" ? texto(dados, "solicitanteId") : undefined,
    organizacaoId: modo === "cliente" ? texto(dados, "organizacaoId") : null,
    assunto: texto(dados, "assunto"),
    descricao: String(dados.get("descricao") ?? ""),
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

/** Público ou interno, no bloco do Solicitante (D-129). */
export async function acaoAlterarVisibilidade(chamadoId: string, _e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const autor = await exigirPermissao("chamados.editar");
  const escolha = texto(dados, "visibilidade");
  if (escolha !== "publico" && escolha !== "interno") return { erro: "Escolha público ou interno." };
  return executarAcao(escolha === "interno" ? "Ticket agora é interno." : "Ticket agora é público.", () =>
    alterarVisibilidade(autor, chamadoId, escolha === "interno", versao(dados)),
  );
}

/** "Opções → Ticket pai/filho → Relacionar a um já existente" (D-112). */
export async function acaoRelacionar(chamadoId: string, _e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const autor = await exigirPermissao("chamados.editar");
  const numero = texto(dados, "numero");
  if (texto(dados, "papel") === "pai") return executarAcao("Ticket pai definido.", () => definirPai(autor, chamadoId, numero, versao(dados)));
  return executarAcao("Ticket filho adicionado.", () => adicionarFilho(autor, chamadoId, numero, versao(dados)));
}

/** "Opções → Ticket pai/filho → Criar novo" (D-115): cria na hora, ligado a este ticket, e fica nesta tela. */
export async function acaoCriarRelacionado(chamadoId: string, _e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const autor = await exigirPermissao("chamados.editar");
  const papel = texto(dados, "papel") === "pai" ? "pai" : "filho";
  let r;
  try {
    // Sem escolha na janela, o servidor mantém a fila e o agente do ticket de origem (D-118).
    const destino = texto(dados, "destino") ? lerDestino(texto(dados, "destino")) : null;
    if (texto(dados, "destino") && !destino) return { erro: "Escolha a fila ou o agente." };
    r = await criarRelacionado(autor, chamadoId, papel, lerEscolha(dados), texto(dados, "assunto"), destino);
  } catch (erro) {
    if (erro instanceof ErroValidacao || erro instanceof ErroPermissao) return { erro: erro.message };
    throw erro;
  }
  if ("erro" in r) return { erro: r.erro };
  refresh();
  return { ok: `Ticket #${r.numero} criado como ${papel} deste e relacionado.`, valores: { numero: String(r.numero) } };
}

export async function acaoDesvincular(chamadoId: string, _e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const autor = await exigirPermissao("chamados.editar");
  return executarAcao("Ligação desfeita.", () => desvincular(autor, chamadoId, texto(dados, "outroId"), versao(dados)));
}

export async function acaoAgendarRetorno(chamadoId: string, _e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const autor = await exigirPermissao("chamados.editar");
  const bruto = texto(dados, "quando");
  const quando = bruto ? deCampoLocal(bruto) : null;
  if (bruto && !quando) return { erro: "Data e hora inválidas." };
  return executarAcao(quando ? "Retorno agendado." : "Agendamento retirado.", () => agendarRetorno(autor, chamadoId, quando, versao(dados)));
}

export async function acaoAlterarDados(chamadoId: string, _e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const autor = await exigirPermissao("chamados.editar");
  try {
    const r = await alterarDados(
      autor,
      chamadoId,
      {
        // D-127: escolher "a definir" (valor vazio) tira o serviço; sem o campo no formulário, não altera.
        servicoId: dados.has("servicoId") ? texto(dados, "servicoId") || null : undefined,
        urgencia: texto(dados, "urgencia") || undefined,
        // D-126: o assunto é editado pelo lápis do título; o formulário lateral não o envia (undefined = não altera).
        assunto: dados.has("assunto") ? texto(dados, "assunto") : undefined,
        // Tags, observadores (D-059/D-060) e justificativa (D-116) não são alterados por aqui: saíram da tela e os dados ficam como estão.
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

/** Olho da conversa (D-132): marca que o agente está vendo o ticket e devolve quem está vendo agora. Falha = lista vazia. */
export async function acaoPresenca(chamadoId: string): Promise<PessoaVendo[]> {
  const autor = await exigirPermissao("chamados.ver_todos");
  try {
    return await presencaDoAgente(autor, chamadoId);
  } catch {
    return [];
  }
}
