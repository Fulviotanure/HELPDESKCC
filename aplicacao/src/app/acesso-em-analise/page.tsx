import type { Metadata } from "next";
import { Suspense } from "react";
import { BotaoSair } from "@/componentes/BotaoSair";
import { CartaoPublico } from "@/componentes/CartaoPublico";
import { exigirArea } from "@/modulos/acesso/sessao";

export const metadata: Metadata = { title: "Acesso em análise" };

async function Conteudo() {
  const pessoa = await exigirArea("acesso-em-analise");
  return (
    <>
      <p className="text-center text-sm text-texto-secundario">
        {pessoa.tipo === "AGENTE"
          ? "Recebemos seu pedido de acesso. Assim que um administrador aprovar, você poderá entrar."
          : "Recebemos seus dados. Nossa equipe vai cadastrar sua empresa e liberar seu acesso."}
      </p>
      <div className="mt-6 flex justify-center">
        <BotaoSair />
      </div>
    </>
  );
}

export default function PaginaAcessoEmAnalise() {
  return (
    <CartaoPublico titulo="Seu acesso está em análise">
      <Suspense fallback={null}>
        <Conteudo />
      </Suspense>
    </CartaoPublico>
  );
}
