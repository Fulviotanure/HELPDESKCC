"use server";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import type { EstadoFormulario } from "@/componentes/formulario";
import { executarAcao, texto } from "@/lib/acao";
import { ErroValidacao } from "@/lib/erros";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { contarFiltro } from "@/modulos/chamados/visoes/consulta";
import {
  alternarVisaoAtiva,
  atualizarVisao,
  criarVisao,
  type DadosVisao,
  excluirVisao,
  moverVisao,
  restaurarPadrao,
} from "@/modulos/chamados/visoes/servico";
import { ErroPermissao } from "@/modulos/permissoes/regras";

// Configuração das visões da lista de tickets (D-037). O servidor valida o JSON (critério 8).

function json(dados: FormData, campo: string): unknown {
  try {
    return JSON.parse(texto(dados, campo) || "null");
  } catch {
    return null;
  }
}

function lerVisao(dados: FormData): DadosVisao {
  return {
    nome: texto(dados, "nome"),
    filtros: json(dados, "filtros"),
    colunas: json(dados, "colunas"),
    ordenarPor: texto(dados, "ordenarPor"),
    ordemDescendente: dados.get("ordemDescendente") === "on",
  };
}

export async function acaoSalvarVisao(id: string | null, _e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const autor = await exigirPermissao("visoes.gerenciar");
  let novoId: string | null = null;
  try {
    if (id) await atualizarVisao(autor, id, lerVisao(dados));
    else novoId = await criarVisao(autor, lerVisao(dados));
  } catch (erro) {
    if (erro instanceof ErroValidacao || erro instanceof ErroPermissao) return { erro: erro.message, valores: { nome: texto(dados, "nome") } };
    throw erro;
  }
  if (novoId) redirect(`/atendimento/configuracoes/visoes/${novoId}`);
  refresh();
  return { ok: "Visão salva." };
}

export async function acaoPreviaVisao(filtrosJson: string): Promise<{ total?: number; erro?: string }> {
  const autor = await exigirPermissao("visoes.gerenciar");
  let filtro: unknown = null;
  try {
    filtro = JSON.parse(filtrosJson);
  } catch {
    return { erro: "Filtro inválido." };
  }
  try {
    return { total: await contarFiltro(autor, filtro) };
  } catch (erro) {
    if (erro instanceof ErroValidacao) return { erro: erro.message };
    throw erro;
  }
}

export async function acaoAlternarVisao(id: string): Promise<void> {
  const autor = await exigirPermissao("visoes.gerenciar");
  await alternarVisaoAtiva(autor, id);
  refresh();
}

export async function acaoMoverVisao(id: string, sentido: "acima" | "abaixo"): Promise<void> {
  const autor = await exigirPermissao("visoes.gerenciar");
  await moverVisao(autor, id, sentido === "acima" ? "acima" : "abaixo");
  refresh();
}

export async function acaoRestaurarVisao(id: string): Promise<EstadoFormulario> {
  const autor = await exigirPermissao("visoes.gerenciar");
  return executarAcao("Padrão de fábrica restaurado.", () => restaurarPadrao(autor, id));
}

export async function acaoExcluirVisao(id: string): Promise<EstadoFormulario> {
  const autor = await exigirPermissao("visoes.gerenciar");
  try {
    await excluirVisao(autor, id);
  } catch (erro) {
    if (erro instanceof ErroValidacao || erro instanceof ErroPermissao) return { erro: erro.message };
    throw erro;
  }
  redirect("/atendimento/configuracoes/visoes");
}
