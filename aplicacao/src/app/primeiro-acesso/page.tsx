import type { Metadata } from "next";
import { Suspense } from "react";
import { BotaoSair } from "@/componentes/BotaoSair";
import { CartaoPublico } from "@/componentes/CartaoPublico";
import { cargosDisponiveis, classificarPrimeiroAcesso } from "@/modulos/acesso/primeiro-acesso";
import { exigirArea } from "@/modulos/acesso/sessao";
import { FormularioCargo, FormularioEmpresa } from "./Formularios";

export const metadata: Metadata = { title: "Primeiro acesso" };

async function Conteudo() {
  const pessoa = await exigirArea("primeiro-acesso");
  const tipo = await classificarPrimeiroAcesso(pessoa.id);
  return (
    <>
      <p className="mb-6 text-center text-sm text-texto-secundario">
        Olá, {pessoa.nome}.{" "}
        {tipo === "AGENTE"
          ? "Escolha seu cargo. Um administrador vai confirmar seu acesso."
          : "Informe a empresa em que você trabalha para acessar seus chamados."}
      </p>
      {tipo === "AGENTE" ? <FormularioCargo cargos={await cargosDisponiveis()} /> : <FormularioEmpresa />}
      <div className="mt-6 flex justify-center">
        <BotaoSair />
      </div>
    </>
  );
}

export default function PaginaPrimeiroAcesso() {
  return (
    <CartaoPublico titulo="Primeiro acesso">
      <Suspense fallback={null}>
        <Conteudo />
      </Suspense>
    </CartaoPublico>
  );
}
