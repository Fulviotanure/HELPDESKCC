"use client";
import { type ReactNode, useEffect, useRef } from "react";

/**
 * Casca do menu da pessoa (D-076): `<details>` abre e fecha sem JavaScript; com ele, fecha ao clicar fora, com Esc e ao
 * escolher um link (a navegação do Next mantém o componente montado, então o menu ficaria aberto).
 */
export function MenuSuspensoPessoa({ gatilho, rotulo, children }: { gatilho: ReactNode; rotulo: string; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const fechar = () => {
      if (ref.current) ref.current.open = false;
    };
    const aoClicar = (e: PointerEvent) => {
      if (ref.current?.open && !ref.current.contains(e.target as Node)) fechar();
    };
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape" && ref.current?.open) {
        fechar();
        ref.current.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", aoClicar);
    document.addEventListener("keydown", aoTeclar);
    return () => {
      document.removeEventListener("pointerdown", aoClicar);
      document.removeEventListener("keydown", aoTeclar);
    };
  }, []);

  return (
    <details ref={ref} className="relative ml-1">
      <summary
        aria-label={rotulo}
        title={rotulo}
        className="flex h-10 cursor-pointer list-none items-center gap-2 rounded-full pl-1 pr-3 hover:bg-hover-linha [&::-webkit-details-marker]:hidden"
      >
        {gatilho}
      </summary>
      <div
        className="absolute right-0 top-12 z-50 w-[300px] max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-cartao border border-borda bg-superficie-elevada shadow-lg"
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("a") && ref.current) ref.current.open = false;
        }}
      >
        {children}
      </div>
    </details>
  );
}
