"use server";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { type EstadoFormulario, valoresDoFormulario } from "@/componentes/formulario";
import { executarAcao, texto } from "@/lib/acao";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import {
  adicionarDominio,
  criarDepartamento,
  excluirDepartamento,
  excluirOrganizacao,
  removerDominio,
  salvarOrganizacao,
} from "@/modulos/organizacoes/servico";

export async function acaoSalvarOrganizacao(id: string | null, _e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const autor = await exigirPermissao("organizacoes.cadastrar");
  const resultado = await salvarOrganizacao(autor, id, dados);
  if ("erros" in resultado) return { erros: resultado.erros, valores: valoresDoFormulario(dados) };
  if (!id) redirect(`/atendimento/organizacoes/${resultado.id}`);
  refresh();
  return { ok: "Organização salva." };
}

export async function acaoExcluirOrganizacao(id: string): Promise<void> {
  const autor = await exigirPermissao("organizacoes.excluir");
  await excluirOrganizacao(autor, id);
  redirect("/atendimento/organizacoes");
}

export async function acaoAdicionarDominio(organizacaoId: string, _e: EstadoFormulario, dados: FormData) {
  const autor = await exigirPermissao("organizacoes.cadastrar");
  return executarAcao("Domínio adicionado.", () => adicionarDominio(autor, organizacaoId, texto(dados, "dominio")));
}

export async function acaoRemoverDominio(dominioId: string): Promise<void> {
  const autor = await exigirPermissao("organizacoes.cadastrar");
  await removerDominio(autor, dominioId);
  refresh();
}

export async function acaoCriarDepartamento(organizacaoId: string, _e: EstadoFormulario, dados: FormData) {
  const autor = await exigirPermissao("departamentos.cadastrar");
  return executarAcao("Departamento criado.", () => criarDepartamento(autor, organizacaoId, texto(dados, "nome")));
}

export async function acaoExcluirDepartamento(departamentoId: string): Promise<void> {
  const autor = await exigirPermissao("departamentos.excluir");
  await excluirDepartamento(autor, departamentoId);
  refresh();
}
