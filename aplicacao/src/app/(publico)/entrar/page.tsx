import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CartaoPublico } from "@/componentes/CartaoPublico";
import { loginGoogleDisponivel } from "@/lib/autenticacao";
import { areaDaPessoa } from "@/modulos/acesso/entrada";
import { estadoDe, obterPessoaLogada } from "@/modulos/acesso/sessao";
import { FormularioEntrar } from "./FormularioEntrar";

export const metadata: Metadata = { title: "Entrar" };

const MENSAGENS_ERRO: Record<string, string> = {
  unable_to_create_session: "Seu acesso não está liberado. Procure a equipe do Conciliador Contábil.",
  account_not_linked: "Não foi possível vincular sua conta Google. Procure a equipe do Conciliador Contábil.",
  signup_disabled: "Cadastro não permitido.",
};

async function Conteudo({ searchParams }: { searchParams: PageProps<"/entrar">["searchParams"] }) {
  const pessoa = await obterPessoaLogada();
  const area = pessoa ? areaDaPessoa(estadoDe(pessoa)) : null;
  if (area) redirect(`/${area}`);

  const { error } = await searchParams;
  const codigo = typeof error === "string" ? error : undefined;
  const erro = codigo ? (MENSAGENS_ERRO[codigo] ?? "Não foi possível entrar. Tente novamente.") : undefined;
  return <FormularioEntrar googleDisponivel={loginGoogleDisponivel} erroInicial={erro} />;
}

export default function PaginaEntrar(props: PageProps<"/entrar">) {
  return (
    <CartaoPublico titulo="Central de Chamados">
      <Suspense fallback={<p className="text-center text-sm text-texto-secundario">Carregando…</p>}>
        <Conteudo searchParams={props.searchParams} />
      </Suspense>
    </CartaoPublico>
  );
}
