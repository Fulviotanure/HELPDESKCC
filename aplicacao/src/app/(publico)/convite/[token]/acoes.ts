"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { autenticacao } from "@/lib/autenticacao";
import { ErroValidacao } from "@/lib/erros";
import { aceitarConvite } from "@/modulos/acesso/convite";

export interface EstadoConvite {
  erro?: string;
}

export async function acaoAceitarConvite(_e: EstadoConvite, dados: FormData): Promise<EstadoConvite> {
  const token = String(dados.get("token") ?? "");
  const senha = String(dados.get("senha") ?? "");
  if (senha !== String(dados.get("confirmacao") ?? "")) return { erro: "As senhas não conferem." };

  let email: string;
  try {
    email = await aceitarConvite(token, senha);
  } catch (erro) {
    if (erro instanceof ErroValidacao) return { erro: erro.message };
    throw erro;
  }
  // Entra já logada (o plugin nextCookies grava o cookie de sessão).
  await autenticacao.api.signInEmail({ body: { email, password: senha }, headers: await headers() });
  redirect("/");
}
