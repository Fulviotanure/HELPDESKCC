"use server";
import { refresh } from "next/cache";
import { ErroValidacao } from "@/lib/erros";
import { aprovarAgente, aprovarCliente, conferirContato, recusar } from "@/modulos/acesso/aprovacoes";
import { exigirAlgumaPermissao } from "@/modulos/acesso/sessao";
import { ErroPermissao } from "@/modulos/permissoes/regras";

export interface EstadoAcao {
  erro?: string;
  ok?: string;
}

async function executar(sucesso: string, acao: () => Promise<void>): Promise<EstadoAcao> {
  try {
    await acao();
  } catch (erro) {
    if (erro instanceof ErroValidacao || erro instanceof ErroPermissao) return { erro: erro.message };
    throw erro;
  }
  refresh();
  return { ok: sucesso };
}

const texto = (dados: FormData, campo: string) => String(dados.get(campo) ?? "");

export async function acaoAprovarAgente(_e: EstadoAcao, dados: FormData): Promise<EstadoAcao> {
  const autor = await exigirAlgumaPermissao(["pessoas.aprovar_agente"]);
  return executar("Agente aprovado.", () => aprovarAgente(autor, texto(dados, "pessoaId"), texto(dados, "perfilId")));
}

export async function acaoAprovarCliente(_e: EstadoAcao, dados: FormData): Promise<EstadoAcao> {
  const autor = await exigirAlgumaPermissao(["pessoas.aprovar_cliente"]);
  return executar("Cliente aprovado.", () => aprovarCliente(autor, texto(dados, "pessoaId")));
}

export async function acaoConferir(_e: EstadoAcao, dados: FormData): Promise<EstadoAcao> {
  const autor = await exigirAlgumaPermissao(["pessoas.aprovar_cliente"]);
  return executar("Contato conferido.", () => conferirContato(autor, texto(dados, "pessoaId")));
}

export async function acaoRecusar(_e: EstadoAcao, dados: FormData): Promise<EstadoAcao> {
  const autor = await exigirAlgumaPermissao(["pessoas.aprovar_agente", "pessoas.aprovar_cliente"]);
  return executar("Solicitação recusada.", () => recusar(autor, texto(dados, "pessoaId"), texto(dados, "motivo")));
}
