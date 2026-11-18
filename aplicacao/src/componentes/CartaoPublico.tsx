import type { ReactNode } from "react";
import { Logo } from "./Logo";

/** Cartão central das telas públicas e de espera (entrar, convite, primeiro acesso...). */
export function CartaoPublico({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <section className="w-full max-w-md rounded-cartao border border-borda bg-superficie p-8 shadow-sm">
        <Logo />
        <h1 className="mt-6 text-center text-2xl font-semibold">{titulo}</h1>
        <div className="mt-6">{children}</div>
      </section>
    </main>
  );
}
