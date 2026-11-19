import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { banco } from "@/lib/banco";
import { escaparLike } from "@/lib/busca";
import { ErroValidacao } from "@/lib/erros";
import { normalizarDominio } from "@/lib/validacao";
import { type AutorDaAcao, garantirPermissao } from "@/modulos/permissoes/regras";

/**
 * Configurações da Etapa 1: equipes (3.3), classificações (3.1) e regras de associação por domínio (3.1, 4.3).
 */

const UUID = /^[0-9a-f-]{36}$/i;
const repetido = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

function nomeValido(texto: string, rotulo: string, max = 100): string {
  const nome = texto.trim();
  if (nome.length < 2 || nome.length > max) throw new ErroValidacao(`Informe o nome ${rotulo}.`);
  return nome;
}

// ─── Equipes ────────────────────────────────────────────────────────────────

export async function listarEquipes(autor: AutorDaAcao) {
  garantirPermissao(autor, "equipes.gerenciar");
  return banco.equipe.findMany({
    orderBy: { nome: "asc" },
    include: {
      membros: {
        where: { pessoa: { excluidoEm: null } },
        include: { pessoa: { select: { id: true, nome: true } } },
        orderBy: { pessoa: { nome: "asc" } },
      },
    },
  });
}

type Transacao = Parameters<Parameters<typeof banco.$transaction>[0]>[0];

/**
 * Equipe nova ou reativada entra nos perfis que já acompanham todas as filas ativas (D-038): quem vê "todas"
 * continua vendo todas. Os demais perfis só ganham a fila se o administrador marcar.
 */
async function incluirNosPerfisQueVeemTodas(tx: Transacao, equipeId: string) {
  const outras = await tx.equipe.findMany({ where: { ativa: true, id: { not: equipeId } }, select: { id: true } });
  // Com menos de 2 outras filas não dá para saber quem "vê todas" (auditoria B9).
  if (outras.length < 2) return;
  const perfis = await tx.perfilAcesso.findMany({ where: { tipo: "AGENTE", sistema: false }, select: { id: true, filas: { select: { equipeId: true } } } });
  const todos = perfis.filter((p) => outras.every((o) => p.filas.some((f) => f.equipeId === o.id)));
  await tx.perfilFila.createMany({ data: todos.map((p) => ({ perfilAcessoId: p.id, equipeId })), skipDuplicates: true });
}

export async function criarEquipe(autor: AutorDaAcao, nomeBruto: string, descricao: string): Promise<string> {
  garantirPermissao(autor, "equipes.gerenciar");
  try {
    return await banco.$transaction(async (tx) => {
      const equipe = await tx.equipe.create({ data: { nome: nomeValido(nomeBruto, "da equipe"), descricao: descricao.trim() || null } });
      await incluirNosPerfisQueVeemTodas(tx, equipe.id);
      return equipe.id;
    });
  } catch (e) {
    if (repetido(e)) throw new ErroValidacao("Já existe uma equipe com este nome.");
    throw e;
  }
}

export async function alternarEquipeAtiva(autor: AutorDaAcao, id: string) {
  garantirPermissao(autor, "equipes.gerenciar");
  const equipe = await banco.equipe.findUnique({ where: { id } });
  if (!equipe) throw new ErroValidacao("Equipe não encontrada.");
  await banco.$transaction(async (tx) => {
    if (!equipe.ativa) await incluirNosPerfisQueVeemTodas(tx, id);
    await tx.equipe.update({ where: { id }, data: { ativa: !equipe.ativa } });
  });
}

export async function adicionarMembro(autor: AutorDaAcao, equipeId: string, pessoaId: string) {
  garantirPermissao(autor, "equipes.gerenciar");
  if (!UUID.test(pessoaId)) throw new ErroValidacao("Escolha um agente.");
  const pessoa = await banco.pessoa.findFirst({ where: { id: pessoaId, tipo: "AGENTE", excluidoEm: null } });
  if (!pessoa) throw new ErroValidacao("Só agentes participam de equipes.");
  await banco.membroEquipe.upsert({
    where: { pessoaId_equipeId: { pessoaId, equipeId } },
    create: { pessoaId, equipeId },
    update: {},
  });
}

export async function removerMembro(autor: AutorDaAcao, equipeId: string, pessoaId: string) {
  garantirPermissao(autor, "equipes.gerenciar");
  await banco.membroEquipe.deleteMany({ where: { equipeId, pessoaId } });
}

export async function agentesAtivos() {
  return banco.pessoa.findMany({
    where: { tipo: "AGENTE", excluidoEm: null, situacaoAcesso: "ATIVA" },
    orderBy: { nome: "asc" },
    select: { id: true, nome: true },
  });
}

// ─── Classificações ─────────────────────────────────────────────────────────

export async function listarClassificacoes(autor: AutorDaAcao) {
  garantirPermissao(autor, "catalogo.gerenciar");
  return banco.classificacao.findMany({
    orderBy: { nome: "asc" },
    include: { _count: { select: { organizacoes: true, pessoas: true } } },
  });
}

export async function criarClassificacao(autor: AutorDaAcao, nomeBruto: string) {
  garantirPermissao(autor, "catalogo.gerenciar");
  try {
    await banco.classificacao.create({ data: { nome: nomeValido(nomeBruto, "da classificação", 50).toUpperCase() } });
  } catch (e) {
    if (repetido(e)) throw new ErroValidacao("Esta classificação já existe.");
    throw e;
  }
}

/** Classificação em uso não é apagada; é desativada (some das listas de escolha). */
export async function alternarClassificacaoAtiva(autor: AutorDaAcao, id: string) {
  garantirPermissao(autor, "catalogo.gerenciar");
  const c = await banco.classificacao.findUnique({ where: { id } });
  if (!c) throw new ErroValidacao("Classificação não encontrada.");
  await banco.classificacao.update({ where: { id }, data: { ativa: !c.ativa } });
}

// ─── Regras de associação ───────────────────────────────────────────────────

export async function listarRegras(autor: AutorDaAcao) {
  garantirPermissao(autor, "regras_associacao.gerenciar");
  return banco.regraAssociacao.findMany({
    orderBy: { dominio: "asc" },
    include: {
      organizacao: { select: { id: true, nomeFantasia: true } },
      perfilAcesso: { select: { nome: true } },
      classificacao: { select: { nome: true } },
    },
  });
}

export async function criarRegra(
  autor: AutorDaAcao,
  dados: { dominio: string; organizacaoId: string; perfilAcessoId: string | null; classificacaoId: string | null },
) {
  garantirPermissao(autor, "regras_associacao.gerenciar");
  const dominio = normalizarDominio(dados.dominio);
  if (!dominio) throw new ErroValidacao("Domínio inválido. Exemplo: empresa.com.br");
  const org = UUID.test(dados.organizacaoId)
    ? await banco.organizacao.findFirst({ where: { id: dados.organizacaoId, tipo: "EMPRESA", excluidoEm: null } })
    : null;
  if (!org) throw new ErroValidacao("Escolha a organização.");
  if (dados.perfilAcessoId) {
    const perfil = await banco.perfilAcesso.findUnique({ where: { id: dados.perfilAcessoId } });
    // Regra de associação só sugere perfis de cliente: e-mail de fora não vira agente.
    if (!perfil || perfil.tipo !== "CLIENTE") throw new ErroValidacao("Escolha um perfil de cliente.");
  }
  try {
    await banco.regraAssociacao.create({
      data: { dominio, organizacaoId: org.id, perfilAcessoId: dados.perfilAcessoId, classificacaoId: dados.classificacaoId },
    });
  } catch (e) {
    if (repetido(e)) throw new ErroValidacao("Já existe uma regra para este domínio.");
    throw e;
  }
}

export async function excluirRegra(autor: AutorDaAcao, id: string) {
  garantirPermissao(autor, "regras_associacao.gerenciar");
  await banco.regraAssociacao.deleteMany({ where: { id } });
}

export async function buscarEmpresas(autor: AutorDaAcao, texto: string) {
  garantirPermissao(autor, "regras_associacao.gerenciar");
  if (texto.trim().length < 2) return [];
  const padrao = `%${escaparLike(texto.trim().slice(0, 100))}%`;
  return banco.$queryRaw<{ id: string; nome: string }[]>`
    SELECT id, "nomeFantasia" AS nome FROM organizacao
    WHERE tipo = 'EMPRESA' AND "excluidoEm" IS NULL
      AND (sem_acento("nomeFantasia") LIKE sem_acento(${padrao}) OR sem_acento(coalesce("razaoSocial", '')) LIKE sem_acento(${padrao}))
    ORDER BY "nomeFantasia" LIMIT 20`;
}
