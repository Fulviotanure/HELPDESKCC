import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Cabecalho } from "@/componentes/atendimento/Cabecalho";
import { BotaoAcao, FormularioLinha } from "@/componentes/FormularioLinha";
import { banco } from "@/lib/banco";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { buscarEmpresas, listarRegras } from "@/modulos/configuracoes/servico";
import { acaoCriarRegra, acaoExcluirRegra } from "../acoes";

export const metadata: Metadata = { title: "Regras de associação" };

const campo = "rounded-campo border border-borda bg-superficie px-3 py-2 text-sm";

async function Conteudo({ searchParams }: { searchParams: PageProps<"/atendimento/configuracoes/regras-associacao">["searchParams"] }) {
  const autor = await exigirPermissao("regras_associacao.gerenciar");
  const sp = await searchParams;
  const busca = typeof sp.org === "string" ? sp.org : "";
  const [regras, empresas, perfis, classificacoes] = await Promise.all([
    listarRegras(autor),
    busca ? buscarEmpresas(autor, busca) : Promise.resolve([]),
    banco.perfilAcesso.findMany({ where: { tipo: "CLIENTE" }, orderBy: { nome: "asc" }, select: { id: true, nome: true } }),
    banco.classificacao.findMany({ where: { ativa: true }, orderBy: { nome: "asc" }, select: { id: true, nome: true } }),
  ]);

  return (
    <>
      <Cabecalho titulo="Regras de associação" />
      <p className="mb-4 text-sm text-texto-secundario">
        Ao cadastrar uma pessoa, o domínio do e-mail sugere a organização, o perfil e a classificação. O agente confirma.
      </p>
      <section className="mb-6 rounded-cartao border border-borda bg-superficie p-6">
        <h2 className="mb-3 text-lg font-semibold">Nova regra</h2>
        <form className="mb-3 flex flex-wrap gap-2" role="search">
          <input name="org" defaultValue={busca} placeholder="Buscar a organização" aria-label="Buscar organização" className={`${campo} min-w-64 flex-1`} />
          <button type="submit" className="rounded-campo border border-borda bg-superficie px-4 py-2 text-sm font-semibold hover:bg-selecao">
            Buscar
          </button>
        </form>
        {busca &&
          (empresas.length ? (
            <FormularioLinha acao={acaoCriarRegra} rotuloBotao="Criar regra">
              <input name="dominio" required placeholder="empresa.com.br" aria-label="Domínio" className={campo} />
              <select name="organizacaoId" required aria-label="Organização" className={campo}>
                {empresas.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nome}
                  </option>
                ))}
              </select>
              <select name="perfilAcessoId" aria-label="Perfil" className={campo} defaultValue="">
                <option value="">Perfil: padrão</option>
                {perfis.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </select>
              <select name="classificacaoId" aria-label="Classificação" className={campo} defaultValue="">
                <option value="">Sem classificação</option>
                {classificacoes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </select>
            </FormularioLinha>
          ) : (
            <p className="text-sm text-texto-secundario">Nenhuma organização encontrada.</p>
          ))}
      </section>
      <div className="overflow-x-auto rounded-cartao border border-borda bg-superficie">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-borda text-texto-secundario">
            <tr>
              <th className="px-4 py-3 font-semibold">Domínio</th>
              <th className="px-4 py-3 font-semibold">Organização</th>
              <th className="px-4 py-3 font-semibold">Perfil</th>
              <th className="px-4 py-3 font-semibold">Classificação</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-borda">
            {regras.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 font-semibold">{r.dominio}</td>
                <td className="px-4 py-3">
                  <Link href={`/atendimento/organizacoes/${r.organizacao.id}`} className="text-link hover:underline">
                    {r.organizacao.nomeFantasia}
                  </Link>
                </td>
                <td className="px-4 py-3">{r.perfilAcesso?.nome ?? "padrão"}</td>
                <td className="px-4 py-3">{r.classificacao?.nome ?? "—"}</td>
                <td className="px-4 py-3 text-right">
                  <BotaoAcao acao={acaoExcluirRegra.bind(null, r.id)} rotulo="excluir" confirmar="Excluir esta regra?" perigo />
                </td>
              </tr>
            ))}
            {regras.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-texto-secundario">
                  Nenhuma regra cadastrada.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default function PaginaRegras(props: PageProps<"/atendimento/configuracoes/regras-associacao">) {
  return (
    <main>
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Conteudo searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}
