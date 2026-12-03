import "server-only";
import { redirect } from "next/navigation";
import type { PessoaLogada } from "@/modulos/acesso/sessao";

/** Meus dados do portal é do cliente (D-077): o agente em visão de cliente (D-048) troca os dados na aba Perfil. */
export async function exigirClienteNoPortal(pessoa: PessoaLogada): Promise<PessoaLogada> {
  if (pessoa.tipo !== "CLIENTE") redirect("/atendimento/perfil");
  return pessoa;
}
