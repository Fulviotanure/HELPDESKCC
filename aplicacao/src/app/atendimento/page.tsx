import type { Metadata } from "next";
import { Suspense } from "react";
import { Cabecalho } from "@/componentes/atendimento/Cabecalho";
import { exigirArea } from "@/modulos/acesso/sessao";

export const metadata: Metadata = { title: "Atendimento" };

// Painel de chamados entra na Etapa 2.
async function Boas() {
  const pessoa = await exigirArea("atendimento");
  return (
    <p className="text-texto-secundario">
      Olá, {pessoa.nome}. O painel de chamados chega na Etapa 2. Use o menu para cadastros e acessos.
    </p>
  );
}

export default function PaginaAtendimento() {
  return (
    <main>
      <Cabecalho titulo="Início" />
      <Suspense fallback={null}>
        <Boas />
      </Suspense>
    </main>
  );
}
