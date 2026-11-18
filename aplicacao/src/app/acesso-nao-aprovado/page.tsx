import type { Metadata } from "next";
import { Suspense } from "react";
import { BotaoSair } from "@/componentes/BotaoSair";
import { CartaoPublico } from "@/componentes/CartaoPublico";
import { exigirArea } from "@/modulos/acesso/sessao";

export const metadata: Metadata = { title: "Acesso não aprovado" };

async function Conteudo() {
  await exigirArea("acesso-nao-aprovado");
  return (
    <>
      <p className="text-center text-sm text-texto-secundario">
        Seu pedido de acesso não foi aprovado. Se acha que houve um engano, fale com a equipe do Conciliador Contábil.
      </p>
      <div className="mt-6 flex justify-center">
        <BotaoSair />
      </div>
    </>
  );
}

export default function PaginaAcessoNaoAprovado() {
  return (
    <CartaoPublico titulo="Acesso não aprovado">
      <Suspense fallback={null}>
        <Conteudo />
      </Suspense>
    </CartaoPublico>
  );
}
