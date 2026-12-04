import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RegistrarAba } from "@/componentes/atendimento/AbasAtendimento";
import { MarcaSemBarra } from "@/componentes/atendimento/EstruturaAtendimento";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { obterTrilhaDoChamado } from "@/modulos/chamados/leitura";
import { FichaPessoa } from "../../../../pessoas/FichaPessoa";
import { TrilhaDoTicket } from "../../TrilhaDoTicket";

export const metadata: Metadata = { title: "Pessoa do ticket" };

/**
 * Pessoa do ticket aberta de dentro dele (D-111): o solicitante principal ou um adicional, com a mesma ficha de Configurações, na aba
 * do ticket e com a trilha dele no topo. Outra pessoa qualquer não abre por aqui.
 */
async function Conteudo({ params, searchParams }: PageProps<"/atendimento/tickets/[numero]/pessoa/[id]">) {
  const autor = await exigirPermissao("chamados.ver_todos");
  const { numero, id } = await params;
  const chamado = await obterTrilhaDoChamado(autor, numero);
  const pessoa = [chamado?.solicitante, ...(chamado?.solicitantesAdicionais.map((s) => s.pessoa) ?? [])].find((p) => p?.id === id);
  if (!chamado || !pessoa) notFound();
  const topo = (
    <div className="mb-3">
      <TrilhaDoTicket numero={chamado.numero} urgente={chamado.urgencia === "URGENTE"} organizacao={chamado.organizacao} pessoa={pessoa} atual="pessoa" />
    </div>
  );
  return (
    <>
      <RegistrarAba numero={chamado.numero} assunto={chamado.assunto} />
      <FichaPessoa id={pessoa.id} sp={await searchParams} caminho={`/atendimento/tickets/${chamado.numero}/pessoa/${pessoa.id}`} topo={topo} />
    </>
  );
}

export default function PaginaFichaPessoaDoTicket(props: PageProps<"/atendimento/tickets/[numero]/pessoa/[id]">) {
  return (
    <main>
      <MarcaSemBarra />
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Conteudo params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}
