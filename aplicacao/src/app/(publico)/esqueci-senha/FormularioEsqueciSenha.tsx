"use client";
import Link from "next/link";
import { useState } from "react";
import { Aviso, BotaoPrimario, Campo } from "@/componentes/formulario";
import { clienteAutenticacao } from "@/lib/autenticacao-cliente";

export function FormularioEsqueciSenha() {
  const [situacao, setSituacao] = useState<"inicio" | "enviando" | "enviado" | "limite">("inicio");

  async function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setSituacao("enviando");
    const email = String(new FormData(evento.currentTarget).get("email") ?? "").trim().toLowerCase();
    const { error } = await clienteAutenticacao.requestPasswordReset({ email, redirectTo: "/redefinir-senha" });
    // Sempre a mesma resposta, exista ou não o e-mail; só o limite de tentativas é informado.
    setSituacao(error?.status === 429 ? "limite" : "enviado");
  }

  return (
    <div className="space-y-4">
      {situacao === "enviado" && (
        <Aviso tipo="sucesso">
          Se o e-mail estiver cadastrado com senha, enviamos um link para criar uma nova (válido por 1 hora).
        </Aviso>
      )}
      {situacao === "limite" && <Aviso tipo="erro">Muitas tentativas. Aguarde alguns minutos.</Aviso>}
      <form onSubmit={enviar} className="space-y-4">
        <Campo rotulo="E-mail" id="email" name="email" type="email" autoComplete="email" required />
        <BotaoPrimario type="submit" disabled={situacao === "enviando"}>
          Enviar link
        </BotaoPrimario>
      </form>
      <p className="text-center text-sm">
        <Link href="/entrar" className="text-link hover:underline">
          Voltar para entrar
        </Link>
      </p>
    </div>
  );
}
