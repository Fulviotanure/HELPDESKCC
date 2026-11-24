import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { formatarDataHora } from "@/lib/datas";
import { exigirArea } from "@/modulos/acesso/sessao";
import { listarChamadosDoCliente } from "@/modulos/chamados/cliente";

export const metadata: Metadata = { title: "Portal do cliente" };

// Provisória: a página Início (blocos) entra no passo 5 da especificação 03.
async function Conteudo() {
  const cliente = await exigirArea("portal");
  const lista = await listarChamadosDoCliente(cliente.id);
  const itens = lista?.itens ?? [];
  return (
    <>
      <h1 className="text-2xl font-semibold">Olá, {cliente.nome}</h1>
      <p className="mt-1 text-sm text-texto-secundario">Seus chamados mais recentes.</p>
      {itens.length === 0 ? (
        <p className="mt-6 text-sm text-texto-secundario">Você ainda não tem chamados.</p>
      ) : (
        <ul className="mt-6 divide-y divide-borda rounded-cartao border border-borda bg-superficie">
          {itens.map((c) => (
            <li key={c.numero}>
              <Link href={`/portal/chamados/${c.numero}`} className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3 hover:bg-selecao">
                <span className="min-w-0">
                  <span className="text-texto-secundario">#{c.numero}</span> <span className="font-medium">{c.assunto}</span>
                </span>
                <span className="text-xs text-texto-secundario">
                  {c.status} · {formatarDataHora(c.atualizadoEm)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default function PaginaPortal() {
  return (
    <Suspense fallback={null}>
      <Conteudo />
    </Suspense>
  );
}
