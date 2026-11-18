import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Cabecalho } from "@/componentes/atendimento/Cabecalho";
import { Paginacao } from "@/componentes/Paginacao";
import { lerPagina } from "@/lib/busca";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { formatarDocumento } from "@/modulos/documentos/cnpj-cpf";
import { listarOrganizacoes, opcoesOrganizacao, ROTULO_SITUACAO_ORGANIZACAO } from "@/modulos/organizacoes/servico";

export const metadata: Metadata = { title: "Organizações" };

const um = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

async function Lista({ searchParams }: { searchParams: PageProps<"/atendimento/organizacoes">["searchParams"] }) {
  const autor = await exigirPermissao("organizacoes.ver");
  const sp = await searchParams;
  const filtros = { busca: um(sp.busca), situacao: um(sp.situacao), classificacaoId: um(sp.classificacao) };
  const [resultado, { classificacoes }] = await Promise.all([
    listarOrganizacoes(autor, { ...filtros, pagina: lerPagina(sp.pagina) }),
    opcoesOrganizacao(),
  ]);
  const campo = "rounded-campo border border-borda bg-superficie px-3 py-2 text-sm";

  return (
    <>
      <Cabecalho
        titulo="Organizações"
        acoes={
          autor.permissoes.has("organizacoes.cadastrar") && (
            <Link href="/atendimento/organizacoes/nova" className="rounded-campo bg-primaria px-4 py-2 text-sm font-semibold text-primaria-texto hover:bg-primaria-hover">
              Nova organização
            </Link>
          )
        }
      />
      <form className="mb-4 flex flex-wrap gap-2" role="search">
        <input
          name="busca"
          defaultValue={filtros.busca}
          placeholder="Nome, razão social, CNPJ/CPF ou domínio"
          aria-label="Buscar"
          className={`${campo} min-w-64 flex-1`}
        />
        <select name="situacao" defaultValue={filtros.situacao ?? ""} aria-label="Situação" className={campo}>
          <option value="">Todas as situações</option>
          {Object.entries(ROTULO_SITUACAO_ORGANIZACAO).map(([v, r]) => (
            <option key={v} value={v}>
              {r}
            </option>
          ))}
        </select>
        <select name="classificacao" defaultValue={filtros.classificacaoId ?? ""} aria-label="Classificação" className={campo}>
          <option value="">Todas as classificações</option>
          {classificacoes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
        <button type="submit" className="rounded-campo border border-borda bg-superficie px-4 py-2 text-sm font-semibold hover:bg-selecao">
          Buscar
        </button>
      </form>
      <div className="overflow-x-auto rounded-cartao border border-borda bg-superficie">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-borda text-texto-secundario">
            <tr>
              <th className="px-4 py-3 font-semibold">Nome fantasia</th>
              <th className="px-4 py-3 font-semibold">CNPJ/CPF</th>
              <th className="px-4 py-3 font-semibold">Cidade</th>
              <th className="px-4 py-3 font-semibold">Situação</th>
              <th className="px-4 py-3 font-semibold">Classificação</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-borda">
            {resultado.itens.map((o) => (
              <tr key={o.id} className="hover:bg-selecao">
                <td className="px-4 py-3">
                  <Link href={`/atendimento/organizacoes/${o.id}`} className="font-semibold text-link hover:underline">
                    {o.nomeFantasia}
                  </Link>
                  <span className="block text-xs text-texto-secundario">{o.razaoSocial}</span>
                </td>
                <td className="px-4 py-3 tabular-nums">{o.cnpjCpf ? formatarDocumento(o.cnpjCpf) : "—"}</td>
                <td className="px-4 py-3">{o.cidade ? `${o.cidade}${o.uf ? `/${o.uf}` : ""}` : "—"}</td>
                <td className="px-4 py-3">{ROTULO_SITUACAO_ORGANIZACAO[o.situacao]}</td>
                <td className="px-4 py-3">{o.classificacao?.nome ?? "—"}</td>
              </tr>
            ))}
            {resultado.itens.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-texto-secundario">
                  Nenhuma organização encontrada.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Paginacao caminho="/atendimento/organizacoes" parametros={{ busca: filtros.busca, situacao: filtros.situacao, classificacao: filtros.classificacaoId }} {...resultado} />
    </>
  );
}

export default function PaginaOrganizacoes(props: PageProps<"/atendimento/organizacoes">) {
  return (
    <main>
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Lista searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}
