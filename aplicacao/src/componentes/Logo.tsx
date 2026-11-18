import Image from "next/image";

/** Logo horizontal; no tema escuro troca para a versão branca. */
export function Logo({ className = "mx-auto h-auto w-56" }: { className?: string }) {
  return (
    <picture>
      <source srcSet="/marca/logo_horizontal_branco_verde.png" media="(prefers-color-scheme: dark)" />
      <Image
        src="/marca/logo_horizontal_indigo_verde.png"
        alt="Conciliador Contábil"
        width={1313}
        height={462}
        priority
        className={className}
      />
    </picture>
  );
}
