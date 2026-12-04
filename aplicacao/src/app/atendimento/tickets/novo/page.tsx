import type { Metadata } from "next";
import { Suspense } from "react";
import { Cabecalho } from "@/componentes/atendimento/Cabecalho";
import { banco } from "@/lib/banco";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { SITUACOES_QUE_IMPEDEM } from "@/modulos/chamados/solicitantes";
import { formatarDocumento } from "@/modulos/documentos/cnpj-cpf";
import { FILA_DE_ENTRADA } from "@/modulos/permissoes/fabrica";
import { acaoAbrirChamado } from "../acoes";
import { type ClienteDaLista, type EmpresaDaLista, FormularioNovoTicket } from "./FormularioNovoTicket";

export const metadata: Metadata = { title: "Novo ticket" };

/**
 * Novo ticket pelo agente (D-119): só assunto e descrição. Aberto "como agente", o solicitante é quem está logado (ticket
 * interno); "para um cliente", escolhe-se a empresa e depois o cliente dela. Entra em Novos na fila de entrada.
 */
async function Conteudo() {
  await exigirPermissao("chamados.editar");
  const [empresas, clientes] = await Promise.all([
    banco.organizacao.findMany({
      where: { tipo: "EMPRESA", excluidoEm: null },
      orderBy: { nomeFantasia: "asc" },
      take: 5000,
      select: { id: true, nomeFantasia: true, cnpjCpf: true },
    }),
    banco.pessoa.findMany({
      where: { excluidoEm: null, tipo: "CLIENTE", situacaoAcesso: { notIn: SITUACOES_QUE_IMPEDEM } },
      orderBy: { nome: "asc" },
      take: 10000,
      select: { id: true, nome: true, email: true, vinculos: { where: { organizacao: { excluidoEm: null } }, select: { organizacaoId: true } } },
    }),
  ]);
  const listaEmpresas: EmpresaDaLista[] = empresas.map((e) => ({ id: e.id, nome: e.nomeFantasia, cnpj: e.cnpjCpf ? formatarDocumento(e.cnpjCpf) : "" }));
  const listaClientes: ClienteDaLista[] = clientes.map((c) => ({ id: c.id, nome: c.nome, email: c.email, empresas: c.vinculos.map((v) => v.organizacaoId) }));
  return (
    <section className="rounded-cartao border border-borda bg-superficie p-6">
      <p className="mb-4 text-sm text-texto-secundario">O ticket entra na fila {FILA_DE_ENTRADA}, em “Novos”, e abre numa aba assim que for criado.</p>
      <FormularioNovoTicket acao={acaoAbrirChamado} empresas={listaEmpresas} clientes={listaClientes} />
    </section>
  );
}

export default function PaginaNovoTicket() {
  return (
    <main>
      <Cabecalho titulo="Novo ticket" trilha={[{ rotulo: "Tickets", href: "/atendimento/tickets" }]} />
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Conteudo />
      </Suspense>
    </main>
  );
}
