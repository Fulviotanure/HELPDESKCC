import type { Metadata } from "next";
import { Suspense } from "react";
import { EmBreve } from "@/componentes/atendimento/EmBreve";
import { exigirPermissao } from "@/modulos/acesso/sessao";

export const metadata: Metadata = { title: "Automações" };

async function Conteudo() {
  await exigirPermissao("catalogo.gerenciar");
  return (
    <EmBreve titulo="Automações">
      <p>Rotinas que rodam por tempo, como lembrar um retorno agendado.</p>
    </EmBreve>
  );
}

export default function PaginaAutomacoes() {
  return (
    <main>
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Conteudo />
      </Suspense>
    </main>
  );
}
