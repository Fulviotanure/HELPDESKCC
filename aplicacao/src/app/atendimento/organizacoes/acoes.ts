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
  definirEmpresaDosAgentes,
  salvarOrganizacao,
} from "@/modulos/organizacoes/servico";
import { consultarCnpj, dentroDoLimite } from "@/modulos/organizacoes/consulta-cnpj";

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

/** Consulta na Receita (BrasilAPI) para preencher o cadastro da empresa (D-042). Só quem cadastra empresas. */
export async function acaoConsultarCnpj(cnpj: string) {
  const pessoa = await exigirPermissao("organizacoes.cadastrar");
  if (!dentroDoLimite(pessoa.id)) return { erro: "Muitas consultas seguidas. Espere um minuto." };
  const r = await consultarCnpj(String(cnpj ?? "").slice(0, 20));
  return "erro" in r ? { erro: r.erro } : { dados: { ...r.dados } as Record<string, string | null> };
}

export async function acaoDefinirEmpresaDosAgentes(organizacaoId: string): Promise<EstadoFormulario> {
  const autor = await exigirPermissao("conta.configurar");
  let vinculados = 0;
  const r = await executarAcao("", async () => {
    vinculados = await definirEmpresaDosAgentes(autor, organizacaoId);
  });
  return r.erro ? r : { ok: "Empresa dos agentes definida. Agentes vinculados agora: " + vinculados + "." };
}
