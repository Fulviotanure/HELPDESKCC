import { redirect } from "next/navigation";
import { Suspense } from "react";
import { areaDaPessoa } from "@/modulos/acesso/entrada";
import { estadoDe, obterPessoaLogada } from "@/modulos/acesso/sessao";

/** A raiz só direciona: agente → /atendimento, cliente → /portal, telas de espera, ou /entrar. */
async function Direcionar(): Promise<null> {
  const pessoa = await obterPessoaLogada();
  const area = pessoa ? areaDaPessoa(estadoDe(pessoa)) : null;
  redirect(area ? `/${area}` : "/entrar");
}

export default function PaginaInicial() {
  return (
    <Suspense fallback={null}>
      <Direcionar />
    </Suspense>
  );
}
