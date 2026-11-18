"use server";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { type EstadoFormulario, valoresDoFormulario } from "@/componentes/formulario";
import { executarAcao, texto } from "@/lib/acao";
import { enviarConvite } from "@/modulos/acesso/convite";
import { exigirArea, exigirPermissao } from "@/modulos/acesso/sessao";
import {
  adicionarEmail,
  adicionarTelefone,
  alterarPerfilDaPessoa,
  atualizarPessoa,
  bloquearPessoa,
  criarPessoa,
  definirEquipes,
  desbloquearPessoa,
  desvincularOrganizacao,
  excluirPessoa,
  removerEmail,
  removerTelefone,
  sugerirPorEmail,
  TIPOS_EMAIL,
  TIPOS_TELEFONE,
  vincularOrganizacao,
} from "@/modulos/pessoas/servico";

// Cada função de serviço confere a permissão exata (cadastrar agente/cliente, excluir...). Aqui só se garante
// agente ativo; o serviço recusa o resto.

export async function acaoCriarPessoa(_e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const autor = await exigirArea("atendimento");
  const r = await executarAcaoComResultado(() => criarPessoa(autor, dados));
  if ("erro" in r) return r;
  if ("erros" in r.valor) return { erros: r.valor.erros, valores: valoresDoFormulario(dados) };
  redirect(`/atendimento/pessoas/${r.valor.id}`);
}

export async function acaoAtualizarPessoa(id: string, _e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const autor = await exigirArea("atendimento");
  const r = await executarAcaoComResultado(() => atualizarPessoa(autor, id, dados));
  if ("erro" in r) return r;
  if ("erros" in r.valor) return { erros: r.valor.erros, valores: valoresDoFormulario(dados) };
  refresh();
  return { ok: "Dados salvos." };
}

async function executarAcaoComResultado<T>(f: () => Promise<T>): Promise<{ valor: T } | { erro: string }> {
  let valor: T | undefined;
  const estado = await executarAcao("", async () => {
    valor = await f();
  });
  return estado.erro ? { erro: estado.erro } : { valor: valor as T };
}

export async function acaoSugerir(email: string) {
  const autor = await exigirPermissao("pessoas.ver");
  return sugerirPorEmail(autor, email);
}

export async function acaoAlterarPerfil(id: string, _e: EstadoFormulario, dados: FormData) {
  const autor = await exigirArea("atendimento");
  return executarAcao("Perfil alterado.", () => alterarPerfilDaPessoa(autor, id, texto(dados, "perfilAcessoId")));
}

export async function acaoBloquear(id: string) {
  const autor = await exigirArea("atendimento");
  return executarAcao("Pessoa bloqueada; sessões encerradas.", () => bloquearPessoa(autor, id));
}

export async function acaoDesbloquear(id: string) {
  const autor = await exigirArea("atendimento");
  return executarAcao("Pessoa desbloqueada.", () => desbloquearPessoa(autor, id));
}

export async function acaoEnviarConvite(id: string) {
  const autor = await exigirPermissao("pessoas.convidar");
  return executarAcao("Convite enviado por e-mail.", () => enviarConvite(autor, id));
}

export async function acaoExcluirPessoa(id: string): Promise<void> {
  const autor = await exigirPermissao("pessoas.excluir");
  await excluirPessoa(autor, id);
  redirect("/atendimento/pessoas");
}

export async function acaoVincular(pessoaId: string, organizacaoId: string, _e: EstadoFormulario, dados: FormData) {
  const autor = await exigirArea("atendimento");
  return executarAcao("Organização vinculada.", () =>
    vincularOrganizacao(autor, pessoaId, organizacaoId, dados.get("gestor") === "on"),
  );
}

export async function acaoAlternarGestor(pessoaId: string, organizacaoId: string, gestor: boolean): Promise<void> {
  const autor = await exigirArea("atendimento");
  await vincularOrganizacao(autor, pessoaId, organizacaoId, gestor);
  refresh();
}

export async function acaoDesvincular(pessoaId: string, organizacaoId: string): Promise<void> {
  const autor = await exigirArea("atendimento");
  await desvincularOrganizacao(autor, pessoaId, organizacaoId);
  refresh();
}

export async function acaoAdicionarEmail(pessoaId: string, _e: EstadoFormulario, dados: FormData) {
  const autor = await exigirArea("atendimento");
  const tipo = texto(dados, "tipo") as (typeof TIPOS_EMAIL)[number];
  return executarAcao("E-mail adicionado.", () => adicionarEmail(autor, pessoaId, texto(dados, "email"), tipo));
}

export async function acaoRemoverEmail(pessoaId: string, emailId: string): Promise<void> {
  const autor = await exigirArea("atendimento");
  await removerEmail(autor, pessoaId, emailId);
  refresh();
}

export async function acaoAdicionarTelefone(pessoaId: string, _e: EstadoFormulario, dados: FormData) {
  const autor = await exigirArea("atendimento");
  const tipo = texto(dados, "tipo") as (typeof TIPOS_TELEFONE)[number];
  return executarAcao("Telefone adicionado.", () =>
    adicionarTelefone(autor, pessoaId, { numero: texto(dados, "numero"), tipo, aceitaContato: dados.get("aceitaContato") === "on" }),
  );
}

export async function acaoRemoverTelefone(pessoaId: string, telefoneId: string): Promise<void> {
  const autor = await exigirArea("atendimento");
  await removerTelefone(autor, pessoaId, telefoneId);
  refresh();
}

export async function acaoDefinirEquipes(pessoaId: string, _e: EstadoFormulario, dados: FormData) {
  const autor = await exigirArea("atendimento");
  const ids = dados.getAll("equipe").filter((v): v is string => typeof v === "string");
  return executarAcao("Equipes salvas.", () => definirEquipes(autor, pessoaId, ids));
}
