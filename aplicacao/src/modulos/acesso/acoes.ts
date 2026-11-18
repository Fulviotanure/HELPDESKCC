"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { autenticacao } from "@/lib/autenticacao";

/** Sair: encerra a sessão no banco e apaga o cookie. */
export async function sair(): Promise<void> {
  await autenticacao.api.signOut({ headers: await headers() }).catch(() => undefined);
  redirect("/entrar");
}
