"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Aviso, BotaoPrimario, BotaoSecundario, Campo } from "@/componentes/formulario";
import { clienteAutenticacao } from "@/lib/autenticacao-cliente";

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
    <div className="space-y-6">
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {googleDisponivel && (
        <>
          <BotaoSecundario type="button" onClick={entrarComGoogle} disabled={enviando}>
            Entrar com Google
          </BotaoSecundario>
          <div className="flex items-center gap-3 text-xs text-texto-secundario">
            <span className="h-px flex-1 bg-borda" /> ou com e-mail e senha <span className="h-px flex-1 bg-borda" />
          </div>
        </>
      )}
      <form onSubmit={entrarComSenha} className="space-y-4">
        <Campo rotulo="E-mail" id="email" name="email" type="email" autoComplete="email" required />
        <Campo rotulo="Senha" id="senha" name="senha" type="password" autoComplete="current-password" required maxLength={128} />
        <BotaoPrimario type="submit" disabled={enviando}>
          Entrar
        </BotaoPrimario>
      </form>
      <p className="text-center text-sm">
        <Link href="/esqueci-senha" className="text-link hover:underline">
          Esqueci a senha
        </Link>
      </p>
    </div>
  );
}
