"use server";
import { type EstadoFormulario, valoresDoFormulario } from "@/componentes/formulario";
import { executarAcao } from "@/lib/acao";
import { exigirPortal } from "@/modulos/acesso/sessao";
import { atualizarEmpresaDoGestor, cadastrarFuncionario, desvincularFuncionario } from "@/modulos/portal/empresa-gestor";

// Empresa e pessoas do Cliente admin (D-092). A empresa nunca vem da tela: o serviço pega a do vínculo de gestor e
// recusa quem está na visão de Cliente, agente ou cliente comum.

export async function acaoSalvarEmpresa(_e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const gestor = await exigirPortal();
  const r = await executarAcao("Dados da empresa salvos.", () => atualizarEmpresaDoGestor(gestor.id, dados));
  return r.erro ? { ...r, valores: valoresDoFormulario(dados) } : r;
}

export async function acaoCadastrarFuncionario(_e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const gestor = await exigirPortal();
  const r = await executarAcao("Funcionário cadastrado. Ele entra com o Google usando este e-mail.", () => cadastrarFuncionario(gestor.id, dados));
  return r.erro ? { ...r, valores: valoresDoFormulario(dados) } : r;
}

export async function acaoRemoverFuncionario(pessoaId: string): Promise<EstadoFormulario> {
  const gestor = await exigirPortal();
  return executarAcao("Funcionário removido da empresa.", () => desvincularFuncionario(gestor.id, pessoaId));
}
