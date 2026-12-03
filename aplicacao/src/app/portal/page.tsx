import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Icone } from "@/componentes/Icones";
import { TabelaChamadosPortal } from "@/componentes/portal/TabelaChamadosPortal";
import { banco } from "@/lib/banco";
import { exigirPortal } from "@/modulos/acesso/sessao";
import { type FiltroInicioCliente, painelInicioDoCliente } from "@/modulos/chamados/cliente";

export const metadata: Metadata = { title: "Início" };

const FILTROS: { valor: FiltroInicioCliente; rotulo: string }[] = [
  { valor: "todos", rotulo: "Todos" },
  { valor: "abertos", rotulo: "Abertos" },
  { valor: "respondidos", rotulo: "Respondidos" },
  { valor: "a-avaliar", rotulo: "A avaliar" },
  { valor: "finalizados", rotulo: "Finalizados" },
];

function filtroDaUrl(valor: string | string[] | undefined): FiltroInicioCliente {
  const v = Array.isArray(valor) ? valor[0] : valor;
  return FILTROS.some((f) => f.valor === v) ? (v as FiltroInicioCliente) : "todos";
}

/**
 * Início do cliente (D-037, D-089; desenho Cliente): saudação com a empresa, Abrir chamado, aviso de solução à espera da
 * aprovação e a tabela de chamados com os filtros Todos, Abertos, Respondidos, A avaliar e Finalizados. O gestor vê os chamados da empresa e a coluna
 * Solicitante; o servidor decide o que cada pessoa enxerga.
 */
async function Conteudo({ searchParams }: { searchParams: PageProps<"/portal">["searchParams"] }) {
  const cliente = await exigirPortal();
  const filtro = filtroDaUrl((await searchParams).filtro);
  const painel = await painelInicioDoCliente(cliente.id, filtro);
  if (!painel) return null;
  const primeiroNome = cliente.nome.split(" ")[0];
  const vinculos = await banco.vinculoOrganizacao.findMany({
    where: { pessoaId: cliente.id, organizacao: { excluidoEm: null } },
    select: { organizacao: { select: { nomeFantasia: true } } },
    orderBy: { organizacao: { nomeFantasia: "asc" } },
  });
  const empresas = vinculos.map((v) => v.organizacao.nomeFantasia).join(", ");
  const { aguardandoAprovacao: aviso } = painel;
  const titulo = painel.daEmpresa ? "Chamados da empresa" : "Meus chamados";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold leading-tight tracking-tight">Olá, {primeiroNome}.</h1>
          {empresas && (
            <p className="mt-1 flex items-center gap-2 text-texto-secundario">
              <Icone nome="mensagem" className="h-4 w-4" />
              {empresas}
            </p>
          )}
        </div>
        <Link
          href="/portal/chamados/novo"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-campo bg-destaque px-4 font-semibold text-destaque-texto hover:bg-destaque-hover max-sm:w-full"
        >
          <Icone nome="mais" className="h-4 w-4" />
          Abrir chamado
        </Link>
      </div>

      {aviso.total > 0 && aviso.primeiro && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-cartao bg-st-resolvido-bg px-[18px] py-3.5 text-st-resolvido-fg">
          <div className="flex min-w-0 items-center gap-3">
            <Icone nome="confirmar" className="h-[18px] w-[18px] shrink-0" />
            <div className="min-w-0">
              <strong className="text-texto">
                {aviso.total === 1 ? "1 chamado resolvido aguarda a sua aprovação" : `${aviso.total} chamados resolvidos aguardam a sua aprovação`}
              </strong>
              <span className="block text-[13px] text-texto-secundario">
                #{aviso.primeiro.numero} {aviso.primeiro.assunto}. Confira a solução e aprove, ou diga o que ainda falta.
              </span>
            </div>
          </div>
          <Link href={`/portal/chamados/${aviso.primeiro.numero}`} className="inline-flex min-h-10 items-center rounded-campo bg-primaria px-4 font-semibold text-primaria-texto hover:bg-primaria-hover">
            Revisar solução
          </Link>
        </div>
      )}

      <section aria-label={titulo} className="overflow-hidden rounded-cartao border border-borda bg-superficie shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-borda px-[18px] py-3.5">
          <h2 className="text-xs font-bold uppercase tracking-[0.06em] text-texto-secundario">{titulo}</h2>
          <nav aria-label="Filtrar chamados" className="inline-flex overflow-hidden rounded-campo border border-borda-forte">
            {FILTROS.map((f, i) => {
              const ativo = f.valor === filtro;
              return (
                <Link
                  key={f.valor}
                  href={f.valor === "todos" ? "/portal" : `/portal?filtro=${f.valor}`}
                  aria-current={ativo ? "true" : undefined}
                  className={`inline-flex min-h-10 items-center gap-2 px-4 font-semibold ${i > 0 ? "border-l border-borda-forte" : ""} ${
                    ativo ? "bg-primaria text-primaria-texto" : "bg-superficie text-texto hover:bg-hover-linha"
                  }`}
                >
                  {f.rotulo}
                  <span className={`inline-flex h-5 min-w-[22px] items-center justify-center rounded-full px-1.5 text-xs font-bold ${ativo ? "bg-primaria-texto text-primaria" : "bg-selecao text-link"}`}>
                    {painel.contagens[f.valor]}
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>
        <TabelaChamadosPortal itens={painel.itens} comSolicitante={painel.daEmpresa} />
      </section>
    </div>
  );
}

export default function PaginaInicioPortal({ searchParams }: PageProps<"/portal">) {
  return (
    <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
      <Conteudo searchParams={searchParams} />
    </Suspense>
  );
}
