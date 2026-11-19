import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { banco } from "@/lib/banco";
import { ErroValidacao } from "@/lib/erros";
import { type AutorDaAcao, garantirPermissao } from "@/modulos/permissoes/regras";
import { VISOES_DE_FABRICA } from "./definicoes";
import { LIMITES_VISAO, validarColunas, validarFiltro, validarOrdenacao } from "./validacao";

/**
 * Configuração das visões (D-037): só quem tem visoes.gerenciar cria, edita, reordena, ativa/desativa, restaura ou
 * exclui. Todo JSON é validado (critério 8).
 */

const UUID = /^[0-9a-f-]{36}$/i;

export async function listarVisoesParaConfigurar(autor: AutorDaAcao) {
  garantirPermissao(autor, "visoes.gerenciar");
  return banco.visaoChamados.findMany({ orderBy: [{ ordem: "asc" }, { nome: "asc" }] });
}

export async function obterVisao(autor: AutorDaAcao, id: string) {
  garantirPermissao(autor, "visoes.gerenciar");
  return UUID.test(id) ? banco.visaoChamados.findUnique({ where: { id } }) : null;
}

export interface DadosVisao {
  nome: string;
  filtros: unknown;
  colunas: unknown;
  ordenarPor: unknown;
  ordemDescendente: boolean;
}

function validar(dados: DadosVisao) {
  const nome = dados.nome.replace(/\s+/g, " ").trim();
  if (nome.length < 2 || nome.length > LIMITES_VISAO.nome) throw new ErroValidacao(`O nome precisa ter de 2 a ${LIMITES_VISAO.nome} caracteres.`);
  const filtros = validarFiltro(dados.filtros);
  if ("erro" in filtros) throw new ErroValidacao(filtros.erro);
  const colunas = validarColunas(dados.colunas);
  if ("erro" in colunas) throw new ErroValidacao(colunas.erro);
  const ordenarPor = validarOrdenacao(dados.ordenarPor);
  if ("erro" in ordenarPor) throw new ErroValidacao(ordenarPor.erro);
  return {
    nome,
    filtros: filtros.ok as unknown as Prisma.InputJsonValue,
    colunas: colunas.ok,
    ordenarPor: ordenarPor.ok,
    ordemDescendente: Boolean(dados.ordemDescendente),
  };
}

function nomeRepetido(erro: unknown) {
  return erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === "P2002";
}

export async function criarVisao(autor: AutorDaAcao, dados: DadosVisao): Promise<string> {
  garantirPermissao(autor, "visoes.gerenciar");
  const v = validar(dados);
  const ultima = await banco.visaoChamados.aggregate({ _max: { ordem: true } });
  try {
    return (await banco.visaoChamados.create({ data: { ...v, ordem: (ultima._max.ordem ?? 0) + 1, criadoPorId: autor.id } })).id;
  } catch (erro) {
    if (nomeRepetido(erro)) throw new ErroValidacao("Já existe uma visão com este nome.");
    throw erro;
  }
}

export async function atualizarVisao(autor: AutorDaAcao, id: string, dados: DadosVisao): Promise<void> {
  garantirPermissao(autor, "visoes.gerenciar");
  if (!UUID.test(id) || !(await banco.visaoChamados.findUnique({ where: { id } }))) throw new ErroValidacao("Visão não encontrada.");
  const v = validar(dados);
  try {
    await banco.visaoChamados.update({ where: { id }, data: v });
  } catch (erro) {
    if (nomeRepetido(erro)) throw new ErroValidacao("Já existe uma visão com este nome.");
    throw erro;
  }
}

export async function alternarVisaoAtiva(autor: AutorDaAcao, id: string): Promise<void> {
  garantirPermissao(autor, "visoes.gerenciar");
  const v = UUID.test(id) ? await banco.visaoChamados.findUnique({ where: { id } }) : null;
  if (!v) throw new ErroValidacao("Visão não encontrada.");
  await banco.visaoChamados.update({ where: { id }, data: { ativa: !v.ativa } });
}

/** Troca a posição no menu com a visão de cima ou de baixo (renumera 1, 2, 3...). */
export async function moverVisao(autor: AutorDaAcao, id: string, sentido: "acima" | "abaixo"): Promise<void> {
  garantirPermissao(autor, "visoes.gerenciar");
  await banco.$transaction(async (tx) => {
    const todas = await tx.visaoChamados.findMany({ orderBy: [{ ordem: "asc" }, { nome: "asc" }], select: { id: true, ordem: true } });
    const i = todas.findIndex((v) => v.id === id);
    if (i < 0) throw new ErroValidacao("Visão não encontrada.");
    const j = sentido === "acima" ? i - 1 : i + 1;
    if (j < 0 || j >= todas.length) return;
    [todas[i], todas[j]] = [todas[j], todas[i]];
    for (const [ordem, v] of todas.entries()) if (v.ordem !== ordem + 1) await tx.visaoChamados.update({ where: { id: v.id }, data: { ordem: ordem + 1 } });
  });
}

/** Volta filtros, colunas e ordenação ao padrão de fábrica (nome e posição também). */
export async function restaurarPadrao(autor: AutorDaAcao, id: string): Promise<void> {
  garantirPermissao(autor, "visoes.gerenciar");
  const v = UUID.test(id) ? await banco.visaoChamados.findUnique({ where: { id } }) : null;
  const fabrica = VISOES_DE_FABRICA.find((f) => f.chave === v?.chaveFabrica);
  if (!v || !fabrica) throw new ErroValidacao("Só visões de fábrica podem ser restauradas.");
  try {
    await banco.visaoChamados.update({
      where: { id },
      data: {
        nome: fabrica.nome,
        filtros: fabrica.filtros as unknown as Prisma.InputJsonValue,
        colunas: fabrica.colunas,
        ordenarPor: fabrica.ordenarPor,
        ordemDescendente: fabrica.ordemDescendente,
      },
    });
  } catch (erro) {
    if (nomeRepetido(erro)) throw new ErroValidacao(`Outra visão já se chama "${fabrica.nome}". Renomeie-a antes.`);
    throw erro;
  }
}

/** Visões de fábrica não são excluídas (desative); as criadas pelo administrador, sim. */
export async function excluirVisao(autor: AutorDaAcao, id: string): Promise<void> {
  garantirPermissao(autor, "visoes.gerenciar");
  const v = UUID.test(id) ? await banco.visaoChamados.findUnique({ where: { id } }) : null;
  if (!v) throw new ErroValidacao("Visão não encontrada.");
  if (v.chaveFabrica) throw new ErroValidacao("Visão de fábrica não é excluída; desative-a.");
  await banco.visaoChamados.delete({ where: { id } });
}
