import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RegistrarAba } from "@/componentes/atendimento/AbasAtendimento";
import { MarcaSemBarra } from "@/componentes/atendimento/EstruturaAtendimento";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { obterTrilhaDoChamado } from "@/modulos/chamados/leitura";
import { FichaEmpresa } from "../../../organizacoes/FichaEmpresa";
import { TrilhaDoTicket } from "../TrilhaDoTicket";

export const metadata: Metadata = { title: "Empresa do ticket" };

/** Empresa do ticket aberta de dentro do ticket (D-111): mesma ficha de Configurações, na aba do ticket e com a trilha dele no topo. */
async function Conteudo({ params, searchParams }: PageProps<"/atendimento/tickets/[numero]/empresa">) {
  const autor = await exigirPermissao("chamados.ver_todos");
  const { numero } = await params;
  const chamado = await obterTrilhaDoChamado(autor, numero);
  if (!chamado || !chamado.organizacao) notFound();
  const topo = (
    <div className="mb-3">
      <TrilhaDoTicket numero={chamado.numero} urgente={chamado.urgencia === "URGENTE"} organizacao={chamado.organizacao} pessoa={chamado.solicitante} atual="empresa" />
    </div>
  );
  return (
    <>
      <RegistrarAba numero={chamado.numero} assunto={chamado.assunto} />
      <FichaEmpresa id={chamado.organizacao.id} sp={await searchParams} caminho={`/atendimento/tickets/${chamado.numero}/empresa`} topo={topo} />
    </>
  );
}

export default function PaginaFichaEmpresaDoTicket(props: PageProps<"/atendimento/tickets/[numero]/empresa">) {
  return (
    <main>
      <MarcaSemBarra />
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Conteudo params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}
