import type { Metadata } from "next";
import { Fragment, Suspense } from "react";
import { Paginacao } from "@/componentes/Paginacao";
import { banco } from "@/lib/banco";
import { ITENS_POR_PAGINA, lerPagina } from "@/lib/busca";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { COLUNAS, type ChaveColuna } from "@/modulos/chamados/visoes/definicoes";
import { listarChamadosDaVisao } from "@/modulos/chamados/visoes/consulta";
import { celula } from "../tickets/celulas";
import { type ColunaTabela, TabelaTickets } from "../tickets/TabelaTickets";

export const metadata: Metadata = { title: "Agendamentos" };

/**
 * Agendamentos (D-070, D-081): página própria, fora da lista de Tickets, com os meus tickets abertos que têm retorno marcado,
 * o mais próximo (ou atrasado) primeiro. O filtro e as colunas vêm da visão de fábrica "agendamentos" (o administrador pode
 * ajustá-la). Um ticket agendado continua aparecendo também nas visões de status da lista de Tickets.
 */
async function Lista({ searchParams }: { searchParams: PageProps<"/atendimento/agendamentos">["searchParams"] }) {
  const autor = await exigirPermissao("chamados.ver_todos");
  const sp = await searchParams;
  const visao = await banco.visaoChamados.findFirst({ where: { chaveFabrica: "agendamentos", ativa: true }, select: { id: true } });
  if (!visao) return <p className="text-sm text-texto-secundario">A visão Agendamentos está desativada. Peça ao administrador para ativá-la.</p>;
  const resultado = await listarChamadosDaVisao(autor, visao.id, { pagina: lerPagina(sp.pagina) });
  if (!resultado) return null;
  const { itens, total, pagina } = resultado;
  const colunas = resultado.visao.colunas.filter((c): c is ChaveColuna => c in COLUNAS);
  const comMeta = !colunas.includes("organizacao") && !colunas.includes("solicitante");
  const cabecalhos: ColunaTabela[] = colunas.map((c) => ({ chave: c, rotulo: COLUNAS[c].rotulo, hrefOrdenar: null, ordem: null }));
  const agora = new Date();

  return (
    <div className="flex flex-col gap-4">
      <header>
        <h1 className="text-2xl font-bold leading-tight tracking-[-0.01em]">Agendamentos</h1>
        <p className="mt-1 text-texto-secundario">Seus tickets abertos com retorno marcado ao cliente, o mais próximo primeiro.</p>
      </header>
      <TabelaTickets
        colunas={cabecalhos}
        linhas={itens.map((c) => ({
          id: c.id,
          numero: c.numero,
          versao: c.versao,
          urgente: c.urgencia === "URGENTE",
          href: `/atendimento/tickets/${c.numero}`,
          celulas: colunas.map((col) => <Fragment key={col}>{celula(col, c, agora, comMeta)}</Fragment>),
        }))}
        lote={null}
        vazio="Nenhum retorno agendado. Marque o retorno na tela do ticket, no bloco Atendimento."
        rodape={
          <Paginacao
            caminho="/atendimento/agendamentos"
            parametros={{}}
            pagina={pagina}
            paginas={Math.max(1, Math.ceil(total / ITENS_POR_PAGINA))}
            total={total}
            semMargem
          />
        }
      />
    </div>
  );
}

export default function PaginaAgendamentos(props: PageProps<"/atendimento/agendamentos">) {
  return (
    <main>
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Lista searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}
