import type { Metadata } from "next";
import { Suspense } from "react";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { FichaPessoa } from "../FichaPessoa";

export const metadata: Metadata = { title: "Pessoa" };

async function Conteudo({ params, searchParams }: PageProps<"/atendimento/pessoas/[id]">) {
  await exigirPermissao("pessoas.ver"); // a ficha confere de novo
  return <FichaPessoa id={(await params).id} sp={await searchParams} />;
}

export default function PaginaPessoa(props: PageProps<"/atendimento/pessoas/[id]">) {
  return (
    <main>
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Conteudo params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}
