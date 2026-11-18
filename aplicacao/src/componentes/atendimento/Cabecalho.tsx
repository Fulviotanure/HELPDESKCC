import Link from "next/link";
import type { ReactNode } from "react";

/** Título da página com trilha e ações à direita. */
export function Cabecalho({
  titulo,
  trilha,
  acoes,
}: {
  titulo: string;
  trilha?: { rotulo: string; href: string }[];
  acoes?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {trilha && (
          <nav className="mb-1 text-sm text-texto-secundario" aria-label="Trilha">
            {trilha.map((t) => (
              <span key={t.href}>
                <Link href={t.href} className="hover:underline">
                  {t.rotulo}
                </Link>
                {" / "}
              </span>
            ))}
          </nav>
        )}
        <h1 className="text-2xl font-semibold">{titulo}</h1>
      </div>
      {acoes}
    </header>
  );
}
