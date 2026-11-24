import type { Metadata } from "next";
import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { ListaChamados } from "@/componentes/portal/ListaChamados";
import { exigirArea } from "@/modulos/acesso/sessao";
import { inicioDoCliente } from "@/modulos/chamados/cliente";

export const metadata: Metadata = { title: "Início" };

function Bloco({ titulo, destaque = false, children }: { titulo: string; destaque?: boolean; children: ReactNode }) {
  return (
    <section className={destaque ? "rounded-cartao border-l-4 border-aviso pl-3" : undefined}>
      <h2 className="mb-2 text-lg font-semibold">{titulo}</h2>
      {children}
    </section>
  );
}

/** Página Início do cliente (D-037; especificação 03, seção 5). */
async function Conteudo() {
  const cliente = await exigirArea("portal");
  const inicio = await inicioDoCliente(cliente.id);
  if (!inicio) return null;
  const primeiroNome = cliente.nome.split(" ")[0];

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Olá, {primeiroNome}</h1>
          <p className="mt-1 text-sm text-texto-secundario">Acompanhe seus chamados com a equipe de suporte.</p>
        </div>
        <Link href="/portal/chamados/novo" className="rounded-campo bg-primaria px-4 py-2 text-sm font-semibold text-primaria-texto hover:bg-primaria-hover">
          Abrir chamado
        </Link>
      </div>

      <div className="space-y-8">
        {inicio.aguardando.length > 0 && (
          <Bloco titulo={`Aguardando sua resposta (${inicio.aguardando.length})`} destaque>
            <ListaChamados itens={inicio.aguardando} vazio="" />
          </Bloco>
        )}
        <Bloco titulo="Em aberto">
          <ListaChamados itens={inicio.abertos} vazio="Nenhum chamado em aberto." />
        </Bloco>
        <Bloco titulo="Resolvidos recentemente">
          <ListaChamados itens={inicio.resolvidosRecentes} vazio="Nenhum chamado resolvido nos últimos 30 dias." />
        </Bloco>
        <p className="text-sm">
          <Link href="/portal/chamados" className="font-semibold text-link hover:underline">
            Ver todos os meus chamados →
          </Link>
        </p>
      </div>
    </>
  );
}

export default function PaginaInicioPortal() {
  return (
    <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
      <Conteudo />
    </Suspense>
  );
}
