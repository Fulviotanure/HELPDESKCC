"use client";
import { type ReactNode, useEffect, useRef } from "react";

/**
 * Casca do menu da pessoa (D-076): `<details>` abre e fecha sem JavaScript; com ele, fecha ao clicar fora, com Esc e ao
 * escolher um link (a navegação do Next mantém o componente montado, então o menu ficaria aberto).
 * D-104: abre com escala e esmaecimento (CSS em globals.css, [data-painel-menu]) e fecha com a animação inversa antes de
 * recolher; com "reduzir movimento", fecha na hora.
 */
function fecharAnimado(menu: HTMLDetailsElement | null) {
  if (!menu?.open) return;
  const painel = menu.querySelector<HTMLElement>("[data-painel-menu]");
  if (!painel || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    menu.open = false;
    return;
  }
  const anim = painel.animate(
    [
      { opacity: 1, transform: "none" },
      { opacity: 0, transform: "scale(0.95) translateY(-4px)" },
    ],
    { duration: 130, easing: "ease-in" },
  );
  anim.onfinish = () => {
    menu.open = false;
  };
}

export function MenuSuspensoPessoa({ gatilho, rotulo, children }: { gatilho: ReactNode; rotulo: string; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const fechar = () => fecharAnimado(ref.current);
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
        onClick={(e) => {
          // Fechar pelo próprio botão também anima (o <details> fecharia de uma vez).
          if (ref.current?.open) {
            e.preventDefault();
            fecharAnimado(ref.current);
          }
        }}
        className="flex h-10 cursor-pointer list-none items-center gap-2 rounded-full pl-1 pr-3 hover:bg-hover-linha [&::-webkit-details-marker]:hidden"
      >
        {gatilho}
      </summary>
      <div
        data-painel-menu=""
        className="absolute right-0 top-12 z-50 w-[300px] max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-cartao border border-borda bg-superficie-elevada shadow-lg"
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("a")) fecharAnimado(ref.current);
        }}
      >
        {children}
      </div>
    </details>
  );
}
