import { sair } from "@/modulos/acesso/acoes";

export function BotaoSair({ className = "text-sm font-semibold text-link hover:underline" }: { className?: string }) {
  return (
    <form action={sair}>
      <button type="submit" className={className}>
        Sair
      </button>
    </form>
  );
}
