import Image from "next/image";

/** Página inicial provisória da Etapa 0: confirma que a aplicação e a identidade visual estão no ar. */
export default function PaginaInicial() {
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <section className="w-full max-w-md rounded-cartao border border-borda bg-superficie p-8 text-center shadow-sm">
        <picture>
          <source srcSet="/marca/logo_horizontal_branco_verde.png" media="(prefers-color-scheme: dark)" />
          <Image
            src="/marca/logo_horizontal_indigo_verde.png"
            alt="Conciliador Contábil"
            width={1313}
            height={462}
            priority
            className="mx-auto h-auto w-56"
          />
        </picture>
        <h1 className="mt-6 text-2xl font-semibold">Central de Chamados</h1>
        <p className="mt-2 text-sm text-texto-secundario">
          Sistema em construção — Etapa 0 (fundação) concluída.
        </p>
        <a
          href="/api/saude"
          className="mt-6 inline-block rounded-campo bg-destaque px-4 py-2 text-sm font-semibold text-destaque-texto hover:opacity-90"
        >
          Verificar saúde do sistema
        </a>
      </section>
    </main>
  );
}
