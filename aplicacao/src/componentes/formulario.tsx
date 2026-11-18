import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";

/** Peças de formulário com os tokens da identidade visual. */

export function Campo({ rotulo, id, ...props }: InputHTMLAttributes<HTMLInputElement> & { rotulo: string; id: string }) {
  return (
    <label htmlFor={id} className="block text-sm font-medium">
      {rotulo}
      <input
        id={id}
        {...props}
        className="mt-1 block w-full rounded-campo border border-borda bg-superficie px-3 py-2 text-texto placeholder:text-texto-desabilitado focus:outline-2 focus:outline-foco"
      />
    </label>
  );
}

export function BotaoPrimario({ children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className="w-full rounded-campo bg-primaria px-4 py-2 text-sm font-semibold text-primaria-texto hover:bg-primaria-hover disabled:opacity-60"
    >
      {children}
    </button>
  );
}

export function BotaoSecundario({ children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className="w-full rounded-campo border border-borda bg-superficie px-4 py-2 text-sm font-semibold text-texto hover:bg-selecao disabled:opacity-60"
    >
      {children}
    </button>
  );
}

export function Aviso({ tipo, children }: { tipo: "erro" | "sucesso" | "info"; children: ReactNode }) {
  const cor = { erro: "border-erro text-erro", sucesso: "border-sucesso text-sucesso", info: "border-info text-info" }[tipo];
  return (
    <p role={tipo === "erro" ? "alert" : "status"} className={`rounded-campo border px-3 py-2 text-sm ${cor}`}>
      {children}
    </p>
  );
}
