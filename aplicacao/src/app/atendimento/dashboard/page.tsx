import type { Metadata } from "next";
import { Suspense } from "react";
import { Cabecalho } from "@/componentes/atendimento/Cabecalho";
import { exigirArea } from "@/modulos/acesso/sessao";

export const metadata: Metadata = { title: "Dashboard" };

// Página reservada (D-037): os indicadores serão definidos pelo usuário.
async function Conteudo() {
  const pessoa = await exigirArea("atendimento");
  return (
    <section className="rounded-cartao border border-dashed border-borda bg-superficie p-8 text-center">
      <p className="font-semibold">Olá, {pessoa.nome}.</p>
      <p className="mt-2 text-sm text-texto-secundario">
        Os indicadores do Dashboard ainda serão definidos. Use o menu <strong>Tickets</strong> para acompanhar suas filas.
      </p>
    </section>
  );
}

export default function PaginaDashboard() {
  return (
    <main>
      <Cabecalho titulo="Dashboard" />
      <Suspense fallback={null}>
        <Conteudo />
      </Suspense>
    </main>
  );
}
