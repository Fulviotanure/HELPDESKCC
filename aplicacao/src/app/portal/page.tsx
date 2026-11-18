import type { Metadata } from "next";
import { Suspense } from "react";
import { BotaoSair } from "@/componentes/BotaoSair";
import { CartaoPublico } from "@/componentes/CartaoPublico";
import { exigirArea } from "@/modulos/acesso/sessao";

export const metadata: Metadata = { title: "Portal do cliente" };

// Provisória até a Etapa 3 (portal).
async function Conteudo() {
  const pessoa = await exigirArea("portal");
  return (
    <>
      <p className="text-center text-sm text-texto-secundario">
        Olá, {pessoa.nome}. Seus chamados aparecerão aqui.
      </p>
      <div className="mt-6 flex justify-center">
        <BotaoSair />
      </div>
    </>
  );
}

export default function PaginaPortal() {
  return (
    <CartaoPublico titulo="Portal do cliente">
      <Suspense fallback={null}>
        <Conteudo />
      </Suspense>
    </CartaoPublico>
  );
}
