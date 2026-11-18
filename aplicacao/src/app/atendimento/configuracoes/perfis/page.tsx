import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Cabecalho } from "@/componentes/atendimento/Cabecalho";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { listarPerfis } from "@/modulos/permissoes/perfis";

export const metadata: Metadata = { title: "Perfis de acesso" };

async function Lista() {
  const autor = await exigirPermissao("perfis.gerenciar");
  const perfis = await listarPerfis(autor);
  return (
    <>
      <Cabecalho
        titulo="Perfis de acesso"
        acoes={
          <Link href="/atendimento/configuracoes/perfis/novo" className="rounded-campo bg-primaria px-4 py-2 text-sm font-semibold text-primaria-texto hover:bg-primaria-hover">
            Novo perfil
          </Link>
        }
      />
      <div className="overflow-x-auto rounded-cartao border border-borda bg-superficie">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-borda text-texto-secundario">
            <tr>
              <th className="px-4 py-3 font-semibold">Perfil</th>
              <th className="px-4 py-3 font-semibold">Tipo</th>
              <th className="px-4 py-3 font-semibold">Permissões</th>
              <th className="px-4 py-3 font-semibold">Pessoas</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-borda">
            {perfis.map((p) => (
              <tr key={p.id} className="hover:bg-selecao">
                <td className="px-4 py-3">
                  <Link href={`/atendimento/configuracoes/perfis/${p.id}`} className="font-semibold text-link hover:underline">
                    {p.nome}
                  </Link>
                  {p.sistema && <span className="ml-2 rounded-campo bg-selecao px-2 py-0.5 text-xs font-semibold">sistema</span>}
                  {p.padrao && <span className="ml-2 rounded-campo bg-selecao px-2 py-0.5 text-xs font-semibold">padrão</span>}
                  {p.descricao && <span className="block text-xs text-texto-secundario">{p.descricao}</span>}
                </td>
                <td className="px-4 py-3">{p.tipo === "AGENTE" ? "Agente" : "Cliente"}</td>
                <td className="px-4 py-3">
                  {p.tipo === "AGENTE" ? p._count.permissoes : p.escopoChamadosCliente === "ORGANIZACAO" ? "Chamados da organização" : "Só os próprios chamados"}
                </td>
                <td className="px-4 py-3">{p._count.pessoas}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default function PaginaPerfis() {
  return (
    <main>
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Lista />
      </Suspense>
    </main>
  );
}
