"use server";
import { refresh } from "next/cache";
import type { EstadoFormulario } from "@/componentes/formulario";
import { ErroValidacao } from "@/lib/erros";
import { exigirArea } from "@/modulos/acesso/sessao";
import { removerFoto, salvarFoto } from "@/modulos/acesso/foto";
import { executarMeusDados } from "@/modulos/acesso/meus-dados-acoes";

// Página Perfil (D-069): cada pessoa só mexe na própria foto (o id vem da sessão, nunca do formulário).

export async function acaoAtualizarFoto(_e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const pessoa = await exigirArea("atendimento");
  const arquivo = dados.get("foto");
  if (!(arquivo instanceof File) || arquivo.size === 0) return { erro: "Escolha uma imagem." };
  try {
    await salvarFoto(pessoa.id, new Uint8Array(await arquivo.arrayBuffer()));
  } catch (erro) {
    if (erro instanceof ErroValidacao) return { erro: erro.message };
    throw erro;
  }
  refresh();
  return { ok: "Foto atualizada." };
}

export async function acaoRemoverFoto(): Promise<EstadoFormulario> {
  const pessoa = await exigirArea("atendimento");
  await removerFoto(pessoa.id);
  refresh();
  return { ok: "Foto removida." };
}

// Meus dados (D-077): nome, e-mail e senha da própria pessoa.
export async function acaoAlterarNome(_e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  return executarMeusDados(await exigirArea("atendimento"), "nome", dados);
}
export async function acaoAlterarEmail(_e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  return executarMeusDados(await exigirArea("atendimento"), "email", dados);
}
export async function acaoAlterarSenha(_e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  return executarMeusDados(await exigirArea("atendimento"), "senha", dados);
}
