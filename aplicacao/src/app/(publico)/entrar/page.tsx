import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { Suspense } from "react";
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

/**
 * Entrar no formato do desenho de Design (D-078): painel da marca à esquerda (índigo, logo grande) e o formulário à direita.
 * No celular o painel vira uma faixa no topo.
 */
export default function PaginaEntrar(props: PageProps<"/entrar">) {
  return (
    <div className="grid flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <aside className="flex flex-col justify-between gap-6 bg-superficie-marca px-6 py-7 text-barra-texto lg:gap-12 lg:px-16 lg:py-14">
        <Image src="/marca/logo_horizontal_branco_verde.png" alt="Conciliador Contábil" width={1313} height={462} priority className="h-auto w-48 lg:w-80" />
        <div>
          <p className="mb-3 text-3xl font-bold leading-tight tracking-tight text-primaria-texto lg:text-[40px]">Central de Chamados</p>
          <p className="text-base leading-relaxed lg:text-lg">Abra, acompanhe e resolva os chamados do Conciliador Contábil em um só lugar.</p>
        </div>
        <p className="hidden text-[13px] text-barra-suave lg:block">Para empresas clientes e para a equipe de suporte.</p>
      </aside>
      <main className="flex flex-col items-center justify-center gap-6 bg-fundo px-5 py-10 lg:px-8">
        <section className="w-full max-w-100" aria-labelledby="titulo-entrar">
          <h1 id="titulo-entrar" className="text-2xl font-bold">
            Entrar
          </h1>
          <p className="mb-6 mt-2 text-[15px] text-texto-secundario">A equipe entra com o Google. Clientes entram com o e-mail e a senha do convite.</p>
          <Suspense fallback={<p className="text-center text-sm text-texto-secundario">Carregando…</p>}>
            <Conteudo searchParams={props.searchParams} />
          </Suspense>
        </section>
        <p className="max-w-100 text-center text-[13px] text-texto-secundario">Ainda não tem acesso? Procure a equipe do Conciliador Contábil.</p>
      </main>
    </div>
  );
}
