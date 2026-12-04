import type { Metadata } from "next";
import { Suspense } from "react";
import { FormularioAbertura } from "@/componentes/portal/FormularioAbertura";
import { banco } from "@/lib/banco";
import { exigirPortal } from "@/modulos/acesso/sessao";
import { catalogoParaFormulario } from "@/modulos/chamados/leitura";
import { acaoAbrirChamadoCliente } from "../../acoes";

export const metadata: Metadata = { title: "Abrir chamado" };

async function Conteudo() {
  const cliente = await exigirPortal();
  const [catalogo, vinculos] = await Promise.all([
    catalogoParaFormulario(),
    banco.vinculoOrganizacao.findMany({
      where: { pessoaId: cliente.id, organizacao: { excluidoEm: null } },
      select: { organizacao: { select: { id: true, nomeFantasia: true } } },
      orderBy: { organizacao: { nomeFantasia: "asc" } },
    }),
  ]);
  // Campos internos ficam no servidor: nem o nome deles vai para o navegador do cliente.
  const camposPorServico = Object.fromEntries(
    Object.entries(catalogo.camposPorServico).map(([servicoId, campos]) => [servicoId, campos.filter((c) => c.visivelCliente)]),
  );
  return (
    <FormularioAbertura
      acao={acaoAbrirChamadoCliente}
      empresas={vinculos.map((v) => ({ id: v.organizacao.id, nome: v.organizacao.nomeFantasia }))}
      servicos={catalogo.servicos}
      orientacaoDosGrupos={catalogo.orientacaoDosGrupos}
      camposPorServico={camposPorServico}
    />
  );
}

export default function PaginaAbrirChamado() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Abrir chamado</h1>
      <p className="mt-1 mb-6 text-sm text-texto-secundario">Conte o que precisa. A equipe de suporte responde por aqui.</p>
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Conteudo />
      </Suspense>
    </>
  );
}
