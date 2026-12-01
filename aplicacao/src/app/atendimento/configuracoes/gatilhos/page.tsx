import type { Metadata } from "next";
import { Suspense } from "react";
import { EmBreve } from "@/componentes/atendimento/EmBreve";
import { exigirPermissao } from "@/modulos/acesso/sessao";

export const metadata: Metadata = { title: "Gatilhos" };

async function Conteudo() {
  await exigirPermissao("catalogo.gerenciar");
  return (
    <EmBreve titulo="Gatilhos">
      <p>Regras que agem na hora em que algo acontece no ticket.</p>
    </EmBreve>
  );
}

export default function PaginaGatilhos() {
  return (
    <main>
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Conteudo />
      </Suspense>
    </main>
  );
}
