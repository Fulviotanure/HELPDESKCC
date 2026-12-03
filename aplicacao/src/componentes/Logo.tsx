import Image from "next/image";

/** Logo horizontal (índigo e verde) para fundo claro. */
export function Logo({ className = "mx-auto h-auto w-56" }: { className?: string }) {
  return (
    <>
      <Image
        src="/marca/logo_horizontal_indigo_verde.png"
        alt="Conciliador Contábil"
        width={1313}
        height={462}
        priority
        className={className}
      />
    </>
  );
}
