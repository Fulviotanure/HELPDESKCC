import type { Metadata } from "next";
import { Suspense } from "react";
import { Cabecalho } from "@/componentes/atendimento/Cabecalho";
import { banco } from "@/lib/banco";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { acaoSalvarPerfil } from "../../acoes";
import { MatrizPerfil } from "../MatrizPerfil";

export const metadata: Metadata = { title: "Novo perfil" };

async function Conteudo() {
  const autor = await exigirPermissao("perfis.gerenciar");
  const equipes = await banco.equipe.findMany({ where: { ativa: true }, orderBy: { nome: "asc" }, select: { id: true, nome: true } });
  return (
    <MatrizPerfil
      acao={acaoSalvarPerfil.bind(null, null)}
      perfil={null}
      podeConceder={[...autor.permissoes]}
      somenteLeitura={false}
      equipes={equipes}
    />
  );
}

export default function PaginaNovoPerfil() {
  return (
    <main>
      <Cabecalho titulo="Novo perfil" trilha={[{ rotulo: "Perfis de acesso", href: "/atendimento/configuracoes/perfis" }]} />
      <Suspense fallback={null}>
        <Conteudo />
      </Suspense>
    </main>
  );
}
