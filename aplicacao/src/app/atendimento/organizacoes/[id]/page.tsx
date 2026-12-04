import type { Metadata } from "next";
import { Suspense } from "react";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { FichaEmpresa } from "../FichaEmpresa";

export const metadata: Metadata = { title: "Empresa" };

async function Conteudo({ params, searchParams }: PageProps<"/atendimento/organizacoes/[id]">) {
  await exigirPermissao("organizacoes.ver"); // a ficha confere de novo
  return <FichaEmpresa id={(await params).id} sp={await searchParams} />;
}

export default function PaginaOrganizacao(props: PageProps<"/atendimento/organizacoes/[id]">) {
  return (
    <main>
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Conteudo params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}
