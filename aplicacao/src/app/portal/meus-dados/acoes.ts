"use server";
import type { EstadoFormulario } from "@/componentes/formulario";
import { exigirPortal } from "@/modulos/acesso/sessao";
import { executarMeusDados } from "@/modulos/acesso/meus-dados-acoes";
import { exigirClienteNoPortal } from "./guarda";

// Meus dados do cliente no portal (D-077). Só cliente ativo; o agente em visão de cliente usa a aba Perfil do atendimento.
export async function acaoAlterarNome(_e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  return executarMeusDados(await exigirClienteNoPortal(await exigirPortal()), "nome", dados);
}
export async function acaoAlterarEmail(_e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  return executarMeusDados(await exigirClienteNoPortal(await exigirPortal()), "email", dados);
}
export async function acaoAlterarSenha(_e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  return executarMeusDados(await exigirClienteNoPortal(await exigirPortal()), "senha", dados);
}
