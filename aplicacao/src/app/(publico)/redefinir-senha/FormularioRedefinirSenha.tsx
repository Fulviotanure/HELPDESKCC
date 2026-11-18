"use client";
import Link from "next/link";
import { useState } from "react";
import { Aviso, BotaoPrimario, Campo } from "@/componentes/formulario";
import { clienteAutenticacao } from "@/lib/autenticacao-cliente";

export function FormularioRedefinirSenha({ token }: { token: string | null }) {
  const [erro, setErro] = useState<string>();
  const [situacao, setSituacao] = useState<"inicio" | "enviando" | "pronto">("inicio");

  if (!token) {
    return (
      <div className="space-y-4">
        <Aviso tipo="erro">Este link é inválido, já foi usado ou expirou.</Aviso>
        <p className="text-center text-sm">
          <Link href="/esqueci-senha" className="text-link hover:underline">
            Pedir um novo link
          </Link>
        </p>
      </div>
    );
  }

  if (situacao === "pronto") {
    return (
      <div className="space-y-4">
        <Aviso tipo="sucesso">Senha alterada. Entre com a nova senha.</Aviso>
        <p className="text-center text-sm">
          <Link href="/entrar" className="text-link hover:underline">
            Ir para entrar
          </Link>
        </p>
      </div>
    );
  }

  async function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const dados = new FormData(evento.currentTarget);
    const senha = String(dados.get("senha") ?? "");
    if (senha !== String(dados.get("confirmacao") ?? "")) return setErro("As senhas não conferem.");
    if (senha.length < 10) return setErro("A senha precisa ter pelo menos 10 caracteres.");
    setSituacao("enviando");
    const { error } = await clienteAutenticacao.resetPassword({ newPassword: senha, token: token! });
    if (error) {
      setErro("Este link é inválido, já foi usado ou expirou.");
      setSituacao("inicio");
      return;
    }
    setSituacao("pronto");
  }

  return (
    <form onSubmit={enviar} className="space-y-4">
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <Campo
        rotulo="Nova senha (mínimo 10 caracteres)"
        id="senha"
        name="senha"
        type="password"
        autoComplete="new-password"
        required
        minLength={10}
        maxLength={128}
      />
      <Campo
        rotulo="Repita a senha"
        id="confirmacao"
        name="confirmacao"
        type="password"
        autoComplete="new-password"
        required
        minLength={10}
        maxLength={128}
      />
      <BotaoPrimario type="submit" disabled={situacao === "enviando"}>
        Salvar senha
      </BotaoPrimario>
    </form>
  );
}
