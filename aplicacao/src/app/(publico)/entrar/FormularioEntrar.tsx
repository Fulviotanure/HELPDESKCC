"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icone } from "@/componentes/Icones";
import { clienteAutenticacao } from "@/lib/autenticacao-cliente";

// Peças no tamanho do desenho Login (campos e botões de 48px, texto de 15px).
const botao = "inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-campo px-4 text-[15px] font-semibold disabled:opacity-60";
const campo =
  "h-12 rounded-campo border border-borda-forte bg-superficie px-3.5 text-[15px] font-normal text-texto placeholder:text-texto-secundario focus:outline-2 focus:outline-foco";

export function FormularioEntrar({ googleDisponivel, erroInicial }: { googleDisponivel: boolean; erroInicial?: string }) {
  const roteador = useRouter();
  const [erro, setErro] = useState(erroInicial);
  const [enviando, setEnviando] = useState(false);

  async function entrarComGoogle() {
    setEnviando(true);
    const { error } = await clienteAutenticacao.signIn.social({
      provider: "google",
      callbackURL: "/",
      newUserCallbackURL: "/primeiro-acesso",
      errorCallbackURL: "/entrar",
    });
    if (error) {
      setErro("Não foi possível iniciar o login com Google.");
      setEnviando(false);
    }
  }

  async function entrarComSenha(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const dados = new FormData(evento.currentTarget);
    setEnviando(true);
    setErro(undefined);
    const { error } = await clienteAutenticacao.signIn.email({
      email: String(dados.get("email") ?? "").trim().toLowerCase(),
      password: String(dados.get("senha") ?? ""),
    });
    if (error) {
      // Mensagem genérica: não revela se o e-mail existe (critério 3).
      setErro(error.status === 429 ? "Muitas tentativas. Aguarde um minuto e tente de novo." : "E-mail ou senha incorretos.");
      setEnviando(false);
      return;
    }
    roteador.replace("/");
    roteador.refresh();
  }

  return (
    <div>
      {googleDisponivel && (
        <>
          <button
            type="button"
            onClick={entrarComGoogle}
            disabled={enviando}
            className={`${botao} border border-borda-forte bg-superficie text-texto hover:bg-hover-linha`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- logo do Google em SVG estático, cores da marca Google */}
            <img src="/marca/google.svg" alt="" width={18} height={18} className="size-[18px]" />
            Entrar com Google
          </button>
          <div className="my-[22px] flex items-center gap-3 text-[13px] text-texto-secundario">
            <span className="h-px flex-1 bg-borda" /> ou com e-mail e senha <span className="h-px flex-1 bg-borda" />
          </div>
        </>
      )}
      <form onSubmit={entrarComSenha} className="flex flex-col gap-4">
        {erro && (
          <div role="alert" className="flex items-start gap-2.5 rounded-campo border border-erro bg-urgente-fundo px-3.5 py-3 text-texto">
            <Icone nome="urgente" className="mt-px h-[18px] w-[18px] shrink-0 text-erro" />
            <span>{erro}</span>
          </div>
        )}
        <label htmlFor="email" className="flex flex-col gap-1.5 font-semibold">
          E-mail
          <input id="email" name="email" type="email" autoComplete="email" placeholder="voce@empresa.com.br" required className={campo} />
        </label>
        <label htmlFor="senha" className="flex flex-col gap-1.5 font-semibold">
          Senha
          <input id="senha" name="senha" type="password" autoComplete="current-password" required maxLength={128} className={campo} />
        </label>
        <button type="submit" disabled={enviando} className={`${botao} bg-primaria text-primaria-texto hover:bg-primaria-hover`}>
          {enviando ? "Entrando…" : "Entrar"}
        </button>
        <Link href="/esqueci-senha" className="self-center font-semibold text-link hover:underline">
          Esqueci a senha
        </Link>
      </form>
    </div>
  );
}
