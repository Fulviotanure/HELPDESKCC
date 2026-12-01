import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Paginacao } from "@/componentes/Paginacao";
import { ListaChamados } from "@/componentes/portal/ListaChamados";
import { exigirPortal } from "@/modulos/acesso/sessao";
import { FILTROS_STATUS_PORTAL, listarChamadosDoCliente } from "@/modulos/chamados/cliente";

export const metadata: Metadata = { title: "Meus chamados" };

const caixa = "mt-1 block w-full rounded-campo border border-borda-forte bg-superficie px-3 py-2 text-sm";

function um(valor: string | string[] | undefined): string {
  return (Array.isArray(valor) ? valor[0] : valor) ?? "";
}

/** Lista do portal (especificação 03, seção 5). Os filtros são só da URL; o servidor decide o que a pessoa vê. */
async function Conteudo({ searchParams }: { searchParams: PageProps<"/portal/chamados">["searchParams"] }) {
  const cliente = await exigirPortal();
  const sp = await searchParams;
  const filtros = { escopo: um(sp.escopo), busca: um(sp.busca), status: um(sp.status), pagina: Number(um(sp.pagina)) || 1 };
  const lista = await listarChamadosDoCliente(cliente.id, filtros);
  if (!lista) return null;
  const empresa = lista.escopo === "empresa";

  return (
    <>
      <form method="get" className="mb-4 grid gap-3 rounded-cartao border border-borda bg-superficie p-4 md:grid-cols-[minmax(0,1fr)_14rem_auto] md:items-end">
        {lista.ehGestor && (
          <fieldset className="md:col-span-3">
            <legend className="text-sm font-medium">Mostrar</legend>
            <div className="mt-1 flex flex-wrap gap-4 text-sm">
              <label className="flex items-center gap-2">
                <input type="radio" name="escopo" value="meus" defaultChecked={!empresa} className="accent-primaria" />
                Meus chamados
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" name="escopo" value="empresa" defaultChecked={empresa} className="accent-primaria" />
                Todos da empresa
              </label>
            </div>
          </fieldset>
        )}
        <label className="block text-sm font-medium">
          Buscar
          <input name="busca" type="search" defaultValue={filtros.busca} maxLength={150} placeholder="Número ou assunto" className={caixa} />
        </label>
        <label className="block text-sm font-medium">
          Situação
          <select name="status" defaultValue={filtros.status in FILTROS_STATUS_PORTAL ? filtros.status : ""} className={caixa}>
            <option value="">Todas</option>
            {Object.entries(FILTROS_STATUS_PORTAL).map(([valor, f]) => (
              <option key={valor} value={valor}>
                {f.rotulo}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="rounded-campo bg-primaria px-4 py-2 text-sm font-semibold text-primaria-texto hover:bg-primaria-hover">
          Filtrar
        </button>
      </form>

      <ListaChamados
        itens={lista.itens}
        comSolicitante={empresa}
        vazio={filtros.busca || filtros.status ? "Nenhum chamado encontrado com esses filtros." : "Você ainda não tem chamados."}
      />
      <Paginacao
        caminho="/portal/chamados"
        parametros={{ escopo: empresa ? "empresa" : undefined, busca: filtros.busca || undefined, status: filtros.status || undefined }}
        pagina={lista.pagina}
        paginas={lista.paginas}
        total={lista.total}
      />
    </>
  );
}

export default function PaginaMeusChamados({ searchParams }: PageProps<"/portal/chamados">) {
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Meus chamados</h1>
        <Link href="/portal/chamados/novo" className="rounded-campo bg-primaria px-4 py-2 text-sm font-semibold text-primaria-texto hover:bg-primaria-hover">
          Abrir chamado
        </Link>
      </div>
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Conteudo searchParams={searchParams} />
      </Suspense>
    </>
  );
}
