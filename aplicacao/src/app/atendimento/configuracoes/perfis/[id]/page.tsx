import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Cabecalho } from "@/componentes/atendimento/Cabecalho";
import { BotaoComRetorno } from "@/componentes/BotaoComRetorno";
import { banco } from "@/lib/banco";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { motivoParaNaoEditarPerfil, obterPerfil } from "@/modulos/permissoes/perfis";
import { acaoExcluirPerfil, acaoSalvarPerfil } from "../../acoes";
import { MatrizPerfil } from "../MatrizPerfil";

export const metadata: Metadata = { title: "Perfil de acesso" };

async function Conteudo({ params }: { params: PageProps<"/atendimento/configuracoes/perfis/[id]">["params"] }) {
  const autor = await exigirPermissao("perfis.gerenciar");
  const { id } = await params;
  const [perfil, equipes] = await Promise.all([
    obterPerfil(autor, id),
    banco.equipe.findMany({ where: { ativa: true }, orderBy: { nome: "asc" }, select: { id: true, nome: true } }),
  ]);
  if (!perfil) notFound();
  const motivo = motivoParaNaoEditarPerfil(autor, perfil);

  return (
    <>
      <Cabecalho
        titulo={perfil.nome}
        trilha={[{ rotulo: "Perfis de acesso", href: "/atendimento/configuracoes/perfis" }]}
        acoes={
          !motivo && (
            <BotaoComRetorno
              acao={acaoExcluirPerfil.bind(null, perfil.id)}
              rotulo="Excluir perfil"
              confirmar="Excluir este perfil? Só é possível se nenhuma pessoa o usar."
              perigo
            />
          )
        }
      />
      <p className="mb-4 text-sm text-texto-secundario">
        {perfil._count.pessoas} {perfil._count.pessoas === 1 ? "pessoa usa" : "pessoas usam"} este perfil. Mudanças valem na hora para todas.
      </p>
      <section className="rounded-cartao border border-borda bg-superficie p-6">
        <MatrizPerfil
          acao={acaoSalvarPerfil.bind(null, perfil.id)}
          perfil={{
            nome: perfil.nome,
            descricao: perfil.descricao,
            tipo: perfil.tipo,
            escopoChamadosCliente: perfil.escopoChamadosCliente,
            padrao: perfil.padrao,
            chaves: perfil.permissoes.map((p) => p.chave),
            filas: perfil.filas.map((f) => f.equipeId),
            sistema: perfil.sistema,
          }}
          equipes={equipes}
          podeConceder={[...autor.permissoes]}
          somenteLeitura={Boolean(motivo)}
          motivoSomenteLeitura={motivo ?? undefined}
        />
      </section>
    </>
  );
}

export default function PaginaPerfil(props: PageProps<"/atendimento/configuracoes/perfis/[id]">) {
  return (
    <main>
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Conteudo params={props.params} />
      </Suspense>
    </main>
  );
}
