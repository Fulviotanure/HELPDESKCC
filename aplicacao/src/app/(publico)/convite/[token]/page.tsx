import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CartaoPublico } from "@/componentes/CartaoPublico";
import { Aviso } from "@/componentes/formulario";
import { consultarConvite } from "@/modulos/acesso/convite";
import { FormularioConvite } from "./FormularioConvite";

export const metadata: Metadata = { title: "Convite", referrer: "no-referrer" };

async function Conteudo({ params }: { params: PageProps<"/convite/[token]">["params"] }) {
  const { token } = await params;
  const convite = await consultarConvite(token);
  if (!convite.valido) {
    return (
      <div className="space-y-4">
        <Aviso tipo="erro">Este convite é inválido, já foi usado ou expirou.</Aviso>
        <p className="text-center text-sm text-texto-secundario">
          Peça um novo convite à equipe do Conciliador Contábil.
        </p>
        <p className="text-center text-sm">
          <Link href="/entrar" className="text-link hover:underline">
            Ir para entrar
          </Link>
        </p>
      </div>
    );
  }
  return (
    <>
      <p className="mb-6 text-center text-sm text-texto-secundario">
        {convite.nome} · {convite.email}
      </p>
      <FormularioConvite token={token} />
    </>
  );
}

export default function PaginaConvite(props: PageProps<"/convite/[token]">) {
  return (
    <CartaoPublico titulo="Bem-vindo(a)">
      <Suspense fallback={null}>
        <Conteudo params={props.params} />
      </Suspense>
    </CartaoPublico>
  );
}
