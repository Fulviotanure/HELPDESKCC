import type { Metadata } from "next";
import { Suspense } from "react";
import { EmBreve } from "@/componentes/atendimento/EmBreve";
import { exigirPermissao } from "@/modulos/acesso/sessao";

export const metadata: Metadata = { title: "Macros" };

async function Conteudo() {
  await exigirPermissao("catalogo.gerenciar");
  return (
    <EmBreve titulo="Macros">
      <p>Respostas prontas que a equipe aplica pela caixa de resposta do ticket.</p>
    </EmBreve>
  );
}

export default function PaginaMacros() {
  return (
    <main>
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Conteudo />
      </Suspense>
    </main>
  );
}
