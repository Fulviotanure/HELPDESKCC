import Link from "next/link";

/** Paginação por link, preservando os filtros da URL. */
export function Paginacao({
  caminho,
  parametros,
  pagina,
  paginas,
  total,
  semMargem = false,
}: {
  caminho: string;
  parametros: Record<string, string | undefined>;
  pagina: number;
  paginas: number;
  total: number;
  /** Dentro de um cartão que já dá o espaço (rodapé da lista de tickets). */
  semMargem?: boolean;
}) {
  const link = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(parametros)) if (v) q.set(k, v);
    if (p > 1) q.set("pagina", String(p));
    const s = q.toString();
    return s ? `${caminho}?${s}` : caminho;
  };
  return (
    <nav className={`${semMargem ? "" : "mt-4 "}flex items-center justify-between text-sm text-texto-secundario`} aria-label="Paginação">
      <span>
        {total} {total === 1 ? "resultado" : "resultados"}
      </span>
      <span className="flex items-center gap-3">
        {pagina > 1 && (
          <Link href={link(pagina - 1)} className="text-link hover:underline">
            Anterior
          </Link>
        )}
        <span>
          Página {pagina} de {paginas}
        </span>
        {pagina < paginas && (
          <Link href={link(pagina + 1)} className="text-link hover:underline">
            Próxima
          </Link>
        )}
      </span>
    </nav>
  );
}
