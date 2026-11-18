import type { Metadata } from "next";
import { Suspense } from "react";
import { CartaoPublico } from "@/componentes/CartaoPublico";
import { FormularioRedefinirSenha } from "./FormularioRedefinirSenha";

export const metadata: Metadata = { title: "Nova senha" };

async function Conteudo({ searchParams }: { searchParams: PageProps<"/redefinir-senha">["searchParams"] }) {
  const { token, error } = await searchParams;
  const valido = typeof token === "string" && token.length > 0 && !error;
  return <FormularioRedefinirSenha token={valido ? token : null} />;
}

export default function PaginaRedefinirSenha(props: PageProps<"/redefinir-senha">) {
  return (
    <CartaoPublico titulo="Criar nova senha">
      <Suspense fallback={null}>
        <Conteudo searchParams={props.searchParams} />
      </Suspense>
    </CartaoPublico>
  );
}
