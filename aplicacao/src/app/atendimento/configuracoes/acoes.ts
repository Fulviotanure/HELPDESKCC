"use server";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import type { EstadoFormulario } from "@/componentes/formulario";
import { executarAcao, texto } from "@/lib/acao";
import { ErroValidacao } from "@/lib/erros";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import {
  adicionarMembro,
  alternarClassificacaoAtiva,
  alternarEquipeAtiva,
  criarClassificacao,
  criarEquipe,
  criarRegra,
  excluirRegra,
  removerMembro,
} from "@/modulos/configuracoes/servico";
import { atualizarPerfil, criarPerfil, type DadosPerfil, excluirPerfil } from "@/modulos/permissoes/perfis";
import { ErroPermissao } from "@/modulos/permissoes/regras";

// ─── Equipes ────────────────────────────────────────────────────────────────

export async function acaoCriarEquipe(_e: EstadoFormulario, dados: FormData) {
  const autor = await exigirPermissao("equipes.gerenciar");
  return executarAcao("Equipe criada.", () => criarEquipe(autor, texto(dados, "nome"), texto(dados, "descricao")));
}

export async function acaoAlternarEquipe(id: string): Promise<void> {
  const autor = await exigirPermissao("equipes.gerenciar");
  await alternarEquipeAtiva(autor, id);
  refresh();
}

export async function acaoAdicionarMembro(equipeId: string, _e: EstadoFormulario, dados: FormData) {
  const autor = await exigirPermissao("equipes.gerenciar");
  return executarAcao("Agente adicionado.", () => adicionarMembro(autor, equipeId, texto(dados, "pessoaId")));
}

export async function acaoRemoverMembro(equipeId: string, pessoaId: string): Promise<void> {
  const autor = await exigirPermissao("equipes.gerenciar");
  await removerMembro(autor, equipeId, pessoaId);
  refresh();
}

// ─── Classificações ─────────────────────────────────────────────────────────

export async function acaoCriarClassificacao(_e: EstadoFormulario, dados: FormData) {
  const autor = await exigirPermissao("catalogo.gerenciar");
  return executarAcao("Classificação criada.", () => criarClassificacao(autor, texto(dados, "nome")));
}

export async function acaoAlternarClassificacao(id: string): Promise<void> {
  const autor = await exigirPermissao("catalogo.gerenciar");
  await alternarClassificacaoAtiva(autor, id);
  refresh();
}

// ─── Regras de associação ───────────────────────────────────────────────────

export async function acaoCriarRegra(_e: EstadoFormulario, dados: FormData) {
  const autor = await exigirPermissao("regras_associacao.gerenciar");
  return executarAcao("Regra criada.", () =>
    criarRegra(autor, {
      dominio: texto(dados, "dominio"),
      organizacaoId: texto(dados, "organizacaoId"),
      perfilAcessoId: texto(dados, "perfilAcessoId") || null,
      classificacaoId: texto(dados, "classificacaoId") || null,
    }),
  );
}

export async function acaoExcluirRegra(id: string): Promise<void> {
  const autor = await exigirPermissao("regras_associacao.gerenciar");
  await excluirRegra(autor, id);
  refresh();
}

// ─── Perfis ─────────────────────────────────────────────────────────────────

function lerPerfil(dados: FormData): DadosPerfil {
  const escopo = texto(dados, "escopoChamadosCliente");
  return {
    nome: texto(dados, "nome"),
    descricao: texto(dados, "descricao") || null,
    tipo: texto(dados, "tipo") === "CLIENTE" ? "CLIENTE" : "AGENTE",
    escopoChamadosCliente: escopo === "PROPRIOS" || escopo === "ORGANIZACAO" ? escopo : null,
    padrao: dados.get("padrao") === "on",
    chaves: dados.getAll("chave").filter((v): v is string => typeof v === "string"),
    filas: dados.getAll("fila").filter((v): v is string => typeof v === "string"),
  };
}

export async function acaoSalvarPerfil(id: string | null, _e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const autor = await exigirPermissao("perfis.gerenciar");
  let novoId: string | null = null;
  try {
    if (id) await atualizarPerfil(autor, id, lerPerfil(dados));
    else novoId = await criarPerfil(autor, lerPerfil(dados));
  } catch (erro) {
    if (erro instanceof ErroValidacao || erro instanceof ErroPermissao) return { erro: erro.message };
    throw erro;
  }
  if (novoId) redirect(`/atendimento/configuracoes/perfis/${novoId}`);
  refresh();
  return { ok: "Perfil salvo." };
}

export async function acaoExcluirPerfil(id: string): Promise<EstadoFormulario> {
  const autor = await exigirPermissao("perfis.gerenciar");
  try {
    await excluirPerfil(autor, id);
  } catch (erro) {
    if (erro instanceof ErroValidacao || erro instanceof ErroPermissao) return { erro: erro.message };
    throw erro;
  }
  redirect("/atendimento/configuracoes/perfis");
}
