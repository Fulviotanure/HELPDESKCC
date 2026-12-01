import Link from "next/link";

/**
 * Abas da tela da pessoa e da empresa (D-073): Cadastro e Tickets. Cada aba é um link (`?aba=tickets`), então o filtro, a página
 * e o endereço sobrevivem a recarregar e a compartilhar.
 */
export function AbasDaFicha({
  caminho,
  ativa,
  abas,
}: {
  caminho: string;
  ativa: string;
  abas: { id: string; rotulo: string; contagem?: number; href?: string }[];
}) {
  return (
    <nav aria-label="Seções" className="mb-6 flex flex-wrap gap-1 border-b border-borda">
      {abas.map((a) => {
        const atual = a.id === ativa;
        return (
          <Link
            key={a.id}
            href={a.href ?? caminho}
            aria-current={atual ? "page" : undefined}
            className={`-mb-px inline-flex min-h-11 items-center gap-2 border-b-2 px-4 text-sm font-semibold ${
              atual ? "border-primaria text-texto" : "border-transparent text-texto-secundario hover:text-texto"
            }`}
          >
            {a.rotulo}
            {a.contagem !== undefined && (
              <span className={`inline-flex h-5 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-bold tabular-nums ${atual ? "bg-primaria text-primaria-texto" : "bg-selecao text-link"}`}>
                {a.contagem}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
