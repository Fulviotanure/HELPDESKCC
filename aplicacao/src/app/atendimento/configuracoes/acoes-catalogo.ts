"use server";
import { refresh } from "next/cache";
import type { EstadoFormulario } from "@/componentes/formulario";
import { executarAcao, texto } from "@/lib/acao";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import {
  alternarCampoAtivo,
  alternarServicoAtivo,
  atualizarCampo,
  atualizarServico,
  criarCampo,
  criarServico,
  type DadosCampo,
  type DadosServico,
  desvincularCampo,
  moverServico,
  vincularCampo,
} from "@/modulos/chamados/catalogo";

// Catálogo de serviços e campos adicionais (especificação 02, passo 4). O serviço confere tudo de novo.

function lerServico(dados: FormData): DadosServico {
  return {
    nome: texto(dados, "nome"),
    paiId: texto(dados, "paiId") || null,
    equipeId: texto(dados, "equipeId") || null,
    orientacao: texto(dados, "orientacao") || null,
  };
}

export async function acaoCriarServico(_e: EstadoFormulario, dados: FormData) {
  const autor = await exigirPermissao("catalogo.gerenciar");
  return executarAcao("Serviço criado.", () => criarServico(autor, lerServico(dados)));
}

export async function acaoAtualizarServico(id: string, _e: EstadoFormulario, dados: FormData) {
  const autor = await exigirPermissao("catalogo.gerenciar");
  return executarAcao("Serviço salvo.", () => atualizarServico(autor, id, lerServico(dados)));
}

export async function acaoAlternarServico(id: string): Promise<void> {
  const autor = await exigirPermissao("catalogo.gerenciar");
  await alternarServicoAtivo(autor, id);
  refresh();
}

export async function acaoMoverServico(id: string, sentido: "acima" | "abaixo"): Promise<void> {
  const autor = await exigirPermissao("catalogo.gerenciar");
  await moverServico(autor, id, sentido === "acima" ? "acima" : "abaixo");
  refresh();
}

function lerCampo(dados: FormData): DadosCampo {
  return {
    nome: texto(dados, "nome"),
    tipo: texto(dados, "tipo"),
    opcoes: texto(dados, "opcoes").split("\n"),
    visivelCliente: dados.get("visivelCliente") === "on",
  };
}

export async function acaoCriarCampo(_e: EstadoFormulario, dados: FormData) {
  const autor = await exigirPermissao("catalogo.gerenciar");
  return executarAcao("Campo criado.", () => criarCampo(autor, lerCampo(dados)));
}

export async function acaoAtualizarCampo(id: string, _e: EstadoFormulario, dados: FormData) {
  const autor = await exigirPermissao("catalogo.gerenciar");
  return executarAcao("Campo salvo.", () => atualizarCampo(autor, id, lerCampo(dados)));
}

export async function acaoAlternarCampo(id: string): Promise<void> {
  const autor = await exigirPermissao("catalogo.gerenciar");
  await alternarCampoAtivo(autor, id);
  refresh();
}

export async function acaoVincularCampo(campoId: string, _e: EstadoFormulario, dados: FormData) {
  const autor = await exigirPermissao("catalogo.gerenciar");
  return executarAcao("Campo ligado ao serviço.", () =>
    vincularCampo(autor, campoId, texto(dados, "servicoId"), dados.get("obrigatorio") === "on"),
  );
}

export async function acaoDesvincularCampo(campoId: string, servicoId: string): Promise<void> {
  const autor = await exigirPermissao("catalogo.gerenciar");
  await desvincularCampo(autor, campoId, servicoId);
  refresh();
}
