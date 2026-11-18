"use client";
import { useActionState } from "react";
import { Aviso, BotaoPrimario, Campo } from "@/componentes/formulario";
import { acaoAceitarConvite } from "./acoes";

export function FormularioConvite({ token }: { token: string }) {
  const [estado, acao, pendente] = useActionState(acaoAceitarConvite, {});
  return (
    <form action={acao} className="space-y-4">
      {estado.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      <input type="hidden" name="token" value={token} />
      <Campo
        rotulo="Crie sua senha (mínimo 10 caracteres)"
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
      <BotaoPrimario type="submit" disabled={pendente}>
        Criar senha e entrar
      </BotaoPrimario>
    </form>
  );
}
