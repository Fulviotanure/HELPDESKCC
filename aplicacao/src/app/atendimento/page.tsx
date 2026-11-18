import type { Metadata } from "next";
import { Suspense } from "react";
import { BotaoSair } from "@/componentes/BotaoSair";
import { exigirArea } from "@/modulos/acesso/sessao";

export const metadata: Metadata = { title: "Atendimento" };

// Provisória (passo 3). A estrutura com barra lateral entra no passo 6 da especificação.
async function Conteudo() {
  const pessoa = await exigirArea("atendimento");
  return (
    <>
      <p className="text-texto-secundario">
        Olá, {pessoa.nome}. Perfil: {pessoa.perfilNome}.
      </p>
      <div className="mt-4">
        <BotaoSair />
      </div>
    </>
  );
}

export default function PaginaAtendimento() {
  return (
    <main className="p-8">
      <h1 className="text-2xl font-semibold">Atendimento</h1>
      <Suspense fallback={null}>
        <Conteudo />
      </Suspense>
    </main>
  );
}
