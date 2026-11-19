import "server-only";
import { Prisma } from "@/generated/prisma/client";
import type { TipoCampoAdicional } from "@/generated/prisma/enums";
import { banco } from "@/lib/banco";
import { ErroValidacao } from "@/lib/erros";
import { type AutorDaAcao, garantirPermissao } from "@/modulos/permissoes/regras";
import { montarArvore, motivoParaNaoMover } from "./arvore";

/**
 * Catálogo de serviços e campos adicionais (especificação 02, seções 3.1 e 3.5). Tudo exige catalogo.gerenciar.
 * Serviço e campo em uso são desativados, nunca apagados.
 */

const UUID = /^[0-9a-f-]{36}$/i;

function exigirId(id: string | null | undefined, mensagem: string): string {
  if (!id || !UUID.test(id)) throw new ErroValidacao(mensagem);
  return id;
}

// ─── Serviços ───────────────────────────────────────────────────────────────

export async function listarCatalogo(autor: AutorDaAcao) {
  garantirPermissao(autor, "catalogo.gerenciar");
  const servicos = await banco.servico.findMany({
    include: {
      equipe: { select: { nome: true } },
      _count: { select: { chamados: true } },
      campos: { select: { obrigatorio: true, campo: { select: { nome: true } } } },
    },
  });
  return montarArvore(servicos);
}

export interface DadosServico {
  nome: string;
  paiId: string | null;
  equipeId: string | null;
  orientacao: string | null;
}

async function validarServico(id: string | null, dados: DadosServico) {
  const nome = dados.nome.replace(/\s+/g, " ").trim();
  if (nome.length < 2 || nome.length > 100) throw new ErroValidacao("O nome precisa ter de 2 a 100 caracteres.");
  const orientacao = dados.orientacao?.trim() || null;
  if (orientacao && orientacao.length > 2000) throw new ErroValidacao("Orientação com no máximo 2000 caracteres.");
  const paiId = dados.paiId ? exigirId(dados.paiId, "Serviço pai inválido.") : null;
  const equipeId = dados.equipeId ? exigirId(dados.equipeId, "Equipe inválida.") : null;
  if (equipeId && !(await banco.equipe.findUnique({ where: { id: equipeId } }))) throw new ErroValidacao("Equipe inválida.");

  const todos = await banco.servico.findMany({ select: { id: true, nome: true, paiId: true, ordem: true, ativo: true } });
  const motivo = motivoParaNaoMover(id, paiId, todos);
  if (motivo) throw new ErroValidacao(motivo);
  const irmaos = todos.filter((s) => s.paiId === paiId && s.id !== id);
  if (irmaos.some((s) => s.nome.localeCompare(nome, "pt-BR", { sensitivity: "base" }) === 0)) {
    throw new ErroValidacao("Já existe um serviço com este nome neste nível.");
  }
  return { nome, orientacao, paiId, equipeId, proximaOrdem: Math.max(0, ...irmaos.map((s) => s.ordem)) + 1 };
}

export async function criarServico(autor: AutorDaAcao, dados: DadosServico): Promise<string> {
  garantirPermissao(autor, "catalogo.gerenciar");
  const v = await validarServico(null, dados);
  const s = await banco.servico.create({
    data: { nome: v.nome, orientacao: v.orientacao, paiId: v.paiId, equipeId: v.equipeId, ordem: v.proximaOrdem },
  });
  return s.id;
}

export async function atualizarServico(autor: AutorDaAcao, id: string, dados: DadosServico): Promise<void> {
  garantirPermissao(autor, "catalogo.gerenciar");
  exigirId(id, "Serviço não encontrado.");
  const atual = await banco.servico.findUnique({ where: { id } });
  if (!atual) throw new ErroValidacao("Serviço não encontrado.");
  const v = await validarServico(id, dados);
  await banco.servico.update({
    where: { id },
    data: {
      nome: v.nome,
      orientacao: v.orientacao,
      equipeId: v.equipeId,
      ...(v.paiId !== atual.paiId ? { paiId: v.paiId, ordem: v.proximaOrdem } : {}),
    },
  });
}

/** Desativar esconde o serviço (e os filhos) da abertura; chamados antigos continuam com ele. */
export async function alternarServicoAtivo(autor: AutorDaAcao, id: string): Promise<void> {
  garantirPermissao(autor, "catalogo.gerenciar");
  exigirId(id, "Serviço não encontrado.");
  const s = await banco.servico.findUnique({ where: { id } });
  if (!s) throw new ErroValidacao("Serviço não encontrado.");
  await banco.servico.update({ where: { id }, data: { ativo: !s.ativo } });
}

/** Troca a posição com o irmão de cima ou de baixo (renumera os irmãos 1, 2, 3...). */
export async function moverServico(autor: AutorDaAcao, id: string, sentido: "acima" | "abaixo"): Promise<void> {
  garantirPermissao(autor, "catalogo.gerenciar");
  exigirId(id, "Serviço não encontrado.");
  await banco.$transaction(async (tx) => {
    const s = await tx.servico.findUnique({ where: { id } });
    if (!s) throw new ErroValidacao("Serviço não encontrado.");
    const irmaos = await tx.servico.findMany({ where: { paiId: s.paiId }, orderBy: [{ ordem: "asc" }, { nome: "asc" }] });
    const i = irmaos.findIndex((x) => x.id === id);
    const j = sentido === "acima" ? i - 1 : i + 1;
    if (j < 0 || j >= irmaos.length) return;
    [irmaos[i], irmaos[j]] = [irmaos[j], irmaos[i]];
    for (const [ordem, irmao] of irmaos.entries()) {
      if (irmao.ordem !== ordem + 1) await tx.servico.update({ where: { id: irmao.id }, data: { ordem: ordem + 1 } });
    }
  });
}

// ─── Campos adicionais ──────────────────────────────────────────────────────

export const TIPOS_CAMPO = ["TEXTO", "NUMERO", "DATA", "LISTA"] as const satisfies TipoCampoAdicional[];
export const ROTULO_TIPO_CAMPO: Record<TipoCampoAdicional, string> = {
  TEXTO: "Texto",
  NUMERO: "Número",
  DATA: "Data",
  LISTA: "Lista de opções",
};

export async function listarCampos(autor: AutorDaAcao) {
  garantirPermissao(autor, "catalogo.gerenciar");
  return banco.campoAdicional.findMany({
    orderBy: { nome: "asc" },
    include: {
      servicos: { include: { servico: { select: { id: true, nome: true } } }, orderBy: { ordem: "asc" } },
      _count: { select: { valores: true } },
    },
  });
}

export interface DadosCampo {
  nome: string;
  tipo: string;
  opcoes: string[];
  visivelCliente: boolean;
}

function validarCampo(dados: DadosCampo) {
  const nome = dados.nome.replace(/\s+/g, " ").trim();
  if (nome.length < 2 || nome.length > 80) throw new ErroValidacao("O nome precisa ter de 2 a 80 caracteres.");
  if (!(TIPOS_CAMPO as readonly string[]).includes(dados.tipo)) throw new ErroValidacao("Escolha o tipo do campo.");
  const tipo = dados.tipo as TipoCampoAdicional;
  const opcoes = tipo === "LISTA" ? [...new Set(dados.opcoes.map((o) => o.trim()).filter(Boolean))] : [];
  if (tipo === "LISTA" && (opcoes.length < 1 || opcoes.length > 50)) throw new ErroValidacao("Lista precisa de 1 a 50 opções (uma por linha).");
  if (opcoes.some((o) => o.length > 100)) throw new ErroValidacao("Cada opção com no máximo 100 caracteres.");
  return { nome, tipo, opcoes, visivelCliente: dados.visivelCliente };
}

function nomeRepetido(erro: unknown) {
  return erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === "P2002";
}

export async function criarCampo(autor: AutorDaAcao, dados: DadosCampo): Promise<string> {
  garantirPermissao(autor, "catalogo.gerenciar");
  const v = validarCampo(dados);
  try {
    return (await banco.campoAdicional.create({ data: v })).id;
  } catch (erro) {
    if (nomeRepetido(erro)) throw new ErroValidacao("Já existe um campo com este nome.");
    throw erro;
  }
}

/** O tipo não muda depois que o campo tem valores gravados (os valores antigos ficariam inválidos). */
export async function atualizarCampo(autor: AutorDaAcao, id: string, dados: DadosCampo): Promise<void> {
  garantirPermissao(autor, "catalogo.gerenciar");
  exigirId(id, "Campo não encontrado.");
  const atual = await banco.campoAdicional.findUnique({ where: { id }, include: { _count: { select: { valores: true } } } });
  if (!atual) throw new ErroValidacao("Campo não encontrado.");
  const v = validarCampo(dados);
  if (v.tipo !== atual.tipo && atual._count.valores > 0) throw new ErroValidacao("O tipo não muda depois que o campo já foi preenchido em tickets.");
  // Interno com valores gravados não vira visível: exporia de uma vez o histórico aos clientes (auditoria M3).
  if (v.visivelCliente && !atual.visivelCliente && atual._count.valores > 0) {
    throw new ErroValidacao("Campo interno já preenchido em tickets não pode passar a ser visível ao cliente. Crie um campo novo.");
  }
  try {
    await banco.campoAdicional.update({ where: { id }, data: v });
  } catch (erro) {
    if (nomeRepetido(erro)) throw new ErroValidacao("Já existe um campo com este nome.");
    throw erro;
  }
}

export async function alternarCampoAtivo(autor: AutorDaAcao, id: string): Promise<void> {
  garantirPermissao(autor, "catalogo.gerenciar");
  exigirId(id, "Campo não encontrado.");
  const c = await banco.campoAdicional.findUnique({ where: { id } });
  if (!c) throw new ErroValidacao("Campo não encontrado.");
  await banco.campoAdicional.update({ where: { id }, data: { ativo: !c.ativo } });
}

/** Liga o campo a um serviço (vale também para os filhos dele). Ligar de novo atualiza "obrigatório". */
export async function vincularCampo(autor: AutorDaAcao, campoId: string, servicoId: string, obrigatorio: boolean): Promise<void> {
  garantirPermissao(autor, "catalogo.gerenciar");
  exigirId(campoId, "Campo não encontrado.");
  exigirId(servicoId, "Escolha o serviço.");
  const [campo, servico] = await Promise.all([
    banco.campoAdicional.findUnique({ where: { id: campoId } }),
    banco.servico.findUnique({ where: { id: servicoId } }),
  ]);
  if (!campo) throw new ErroValidacao("Campo não encontrado.");
  if (!servico) throw new ErroValidacao("Escolha o serviço.");
  const ordem = (await banco.servicoCampo.count({ where: { servicoId } })) + 1;
  await banco.servicoCampo.upsert({
    where: { servicoId_campoId: { servicoId, campoId } },
    create: { servicoId, campoId, obrigatorio, ordem },
    update: { obrigatorio },
  });
}

export async function desvincularCampo(autor: AutorDaAcao, campoId: string, servicoId: string): Promise<void> {
  garantirPermissao(autor, "catalogo.gerenciar");
  exigirId(campoId, "Campo não encontrado.");
  exigirId(servicoId, "Serviço não encontrado.");
  await banco.servicoCampo.deleteMany({ where: { campoId, servicoId } });
}
