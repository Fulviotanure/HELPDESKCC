"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITENS = [
  { rotulo: "Início", href: "/portal" },
  { rotulo: "Meus chamados", href: "/portal/chamados" },
  { rotulo: "Abrir chamado", href: "/portal/chamados/novo" },
] as const;

/** Item ativo: o mais específico que casa com a rota (Abrir chamado não acende Meus chamados). */
function ativo(caminho: string): string | null {
  const casam = ITENS.filter((i) => caminho === i.href || (i.href !== "/portal" && caminho.startsWith(`${i.href}/`)));
  return casam.sort((a, b) => b.href.length - a.href.length)[0]?.href ?? null;
}

function Links({ atual }: { atual: string | null }) {
  return (
    <nav aria-label="Portal" className="-mb-px flex gap-1 overflow-x-auto">
      {ITENS.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          aria-current={atual === i.href ? "page" : undefined}
          className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm font-semibold ${
            atual === i.href ? "border-primaria text-texto" : "border-transparent text-texto-secundario hover:text-texto"
          }`}
        >
          {i.rotulo}
        </Link>
      ))}
    </nav>
  );
}

/** Menu com o item da rota atual destacado. Usa usePathname: fica dentro de <Suspense> (Cache Components). */
export function MenuPortal() {
  return <Links atual={ativo(usePathname())} />;
}

/** Mesmo menu sem destaque, para o fallback do <Suspense>. */
export function MenuPortalEstatico() {
  return <Links atual={null} />;
}
