"use client";
import { limparArmazenamentoDoAtendimento } from "@/lib/armazenamento-local";
import { sair } from "@/modulos/acesso/acoes";

/** Sair: antes de encerrar a sessão, apaga o que o atendimento guardou no navegador (rascunhos, abas). */
export function BotaoSair({ className = "text-sm font-semibold text-link hover:underline" }: { className?: string }) {
  return (
    <form action={sair} onSubmit={limparArmazenamentoDoAtendimento}>
      <button type="submit" className={className}>
        Sair
      </button>
    </form>
  );
}
