import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Cabecalho } from "@/componentes/atendimento/Cabecalho";
import { Paginacao } from "@/componentes/Paginacao";
import { SelecaoCampo } from "@/componentes/SelecaoFlutuante";
import { banco } from "@/lib/banco";
import { lerPagina } from "@/lib/busca";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { listarPessoas, ROTULO_SITUACAO_ACESSO } from "@/modulos/pessoas/servico";

export const metadata: Metadata = { title: "Pessoas" };

const um = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

async function Lista({ searchParams }: { searchParams: PageProps<"/atendimento/pessoas">["searchParams"] }) {
  const autor = await exigirPermissao("pessoas.ver");
  const sp = await searchParams;
  const filtros = { busca: um(sp.busca), tipo: um(sp.tipo), situacao: um(sp.situacao), perfilId: um(sp.perfil) };
  const [resultado, perfis] = await Promise.all([
    listarPessoas(autor, { ...filtros, pagina: lerPagina(sp.pagina) }),
    banco.perfilAcesso.findMany({ orderBy: { nome: "asc" }, select: { id: true, nome: true } }),
  ]);
  const podeCadastrar = autor.permissoes.has("pessoas.cadastrar_cliente") || autor.permissoes.has("pessoas.cadastrar_agente");
  const campo = "rounded-campo border border-borda-forte bg-superficie px-3 py-2 text-sm";

  return (
    <>
      <Cabecalho
        titulo={filtros.tipo === "AGENTE" ? "Agentes" : filtros.tipo === "CLIENTE" ? "Clientes" : "Pessoas"}
        acoes={
          podeCadastrar && (
            <Link href="/atendimento/pessoas/nova" className="rounded-campo bg-primaria px-4 py-2 text-sm font-semibold text-primaria-texto hover:bg-primaria-hover">
              Nova pessoa
            </Link>
          )
        }
      />
      <form className="mb-4 flex flex-wrap gap-2" role="search">
        <input
          name="busca"
          defaultValue={filtros.busca}
          placeholder="Nome, e-mail, CPF ou empresa"
          aria-label="Buscar"
          className={`${campo} min-w-64 flex-1`}
        />
        <SelecaoCampo
          key={`tipo-${filtros.tipo ?? ""}`}
          rotulo="Tipo"
          ocultarRotulo
          name="tipo"
          className="w-48"
          valorInicial={filtros.tipo ?? ""}
          vazio="Agentes e clientes"
          opcoes={[
            { valor: "AGENTE", rotulo: "Agentes" },
            { valor: "CLIENTE", rotulo: "Clientes" },
          ]}
        />
        <SelecaoCampo
          key={`situacao-${filtros.situacao ?? ""}`}
          rotulo="Situação"
          ocultarRotulo
          name="situacao"
          className="w-52"
          valorInicial={filtros.situacao ?? ""}
          vazio="Todas as situações"
          opcoes={Object.entries(ROTULO_SITUACAO_ACESSO).map(([valor, rotulo]) => ({ valor, rotulo }))}
        />
        <SelecaoCampo
          key={`perfil-${filtros.perfilId ?? ""}`}
          rotulo="Perfil"
          ocultarRotulo
          name="perfil"
          className="w-52"
          valorInicial={filtros.perfilId ?? ""}
          vazio="Todos os perfis"
          opcoes={perfis.map((p) => ({ valor: p.id, rotulo: p.nome }))}
        />
        <button type="submit" className="rounded-campo border border-borda-forte bg-superficie px-4 py-2 text-sm font-semibold hover:bg-selecao">
          Buscar
        </button>
      </form>
      <div className="overflow-x-auto rounded-cartao border border-borda bg-superficie">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-borda text-texto-secundario">
            <tr>
              <th className="px-4 py-3 font-semibold">Nome</th>
              <th className="px-4 py-3 font-semibold">Empresas</th>
              <th className="px-4 py-3 font-semibold">Perfil</th>
              <th className="px-4 py-3 font-semibold">Acesso</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-borda">
            {resultado.itens.map((p) => (
              <tr key={p.id} className="hover:bg-selecao">
                <td className="px-4 py-3">
                  <Link href={`/atendimento/pessoas/${p.id}`} className="font-semibold text-link hover:underline">
                    {p.nome}
                  </Link>
                  <span className="block text-xs text-texto-secundario">{p.email ?? "sem e-mail"}</span>
                </td>
                <td className="px-4 py-3">{p.vinculos.map((v) => v.organizacao.nomeFantasia).join(", ") || "—"}</td>
                <td className="px-4 py-3">{p.perfilAcesso?.nome ?? "—"}</td>
                <td className="px-4 py-3">{ROTULO_SITUACAO_ACESSO[p.situacaoAcesso]}</td>
              </tr>
            ))}
            {resultado.itens.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-texto-secundario">
                  Nenhuma pessoa encontrada.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Paginacao
        caminho="/atendimento/pessoas"
        parametros={{ busca: filtros.busca, tipo: filtros.tipo, situacao: filtros.situacao, perfil: filtros.perfilId }}
        {...resultado}
      />
    </>
  );
}

export default function PaginaPessoas(props: PageProps<"/atendimento/pessoas">) {
  return (
    <main>
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Lista searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}
