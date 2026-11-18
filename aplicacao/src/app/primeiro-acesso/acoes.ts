"use server";
import { redirect } from "next/navigation";
import { ErroValidacao } from "@/lib/erros";
import { concluirPrimeiroAcessoAgente, concluirPrimeiroAcessoCliente } from "@/modulos/acesso/primeiro-acesso";
import { exigirArea } from "@/modulos/acesso/sessao";

export interface EstadoFormulario {
  erro?: string;
}

export async function enviarCargo(_anterior: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const pessoa = await exigirArea("primeiro-acesso");
  try {
    await concluirPrimeiroAcessoAgente(pessoa.id, String(dados.get("perfil") ?? ""));
  } catch (erro) {
    if (erro instanceof ErroValidacao) return { erro: erro.message };
    throw erro;
  }
  redirect("/acesso-em-analise");
}

export async function enviarEmpresa(_anterior: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const pessoa = await exigirArea("primeiro-acesso");
  let resultado;
  try {
    resultado = await concluirPrimeiroAcessoCliente(pessoa.id, {
      empresa: String(dados.get("empresa") ?? ""),
      cnpj: String(dados.get("cnpj") ?? ""),
    });
  } catch (erro) {
    if (erro instanceof ErroValidacao) return { erro: erro.message };
    throw erro;
  }
  redirect(resultado === "VINCULADO" ? "/portal" : "/acesso-em-analise");
}
