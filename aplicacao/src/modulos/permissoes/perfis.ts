import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { banco } from "@/lib/banco";
import { ErroValidacao } from "@/lib/erros";
import { type AutorDaAcao, ErroPermissao, garantirPermissao, permissoesQueNaoPodeConceder, validarChavesDoPerfil } from "./regras";

/**
 * Perfis de acesso configuráveis (D-026). Proteções 1, 2, 3, 5, 6 e 7 da especificação 3.4; critérios 7, 8 e 9.
 * Além delas: ninguém edita ou exclui um perfil que tenha permissões que não possui (mesma ideia da D-033).
 */

export interface DadosPerfil {
  nome: string;
  descricao: string | null;
  tipo: "AGENTE" | "CLIENTE";
  escopoChamadosCliente: "PROPRIOS" | "ORGANIZACAO" | null;
  padrao: boolean;
  chaves: string[];
  /** Filas (equipes) que o perfil acompanha (D-038). Só para perfil de agente. */
  filas?: string[];
}

export async function listarPerfis(autor: AutorDaAcao) {
  garantirPermissao(autor, "perfis.gerenciar");
  return banco.perfilAcesso.findMany({
    orderBy: [{ tipo: "asc" }, { nome: "asc" }],
    include: { _count: { select: { pessoas: { where: { excluidoEm: null } }, permissoes: true } } },
  });
}

export async function obterPerfil(autor: AutorDaAcao, id: string) {
  garantirPermissao(autor, "perfis.gerenciar");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return banco.perfilAcesso.findUnique({
    where: { id },
    include: { permissoes: { select: { chave: true } }, filas: { select: { equipeId: true } }, _count: { select: { pessoas: { where: { excluidoEm: null } } } } },
  });
}

/** Motivo pelo qual o autor não pode editar este perfil, ou null. */
export function motivoParaNaoEditarPerfil(
  autor: AutorDaAcao & { perfilAcessoId?: string | null },
  perfil: { id: string; sistema: boolean; permissoes: { chave: string }[] },
): string | null {
  if (perfil.sistema) return "O perfil Administradores é de sistema e não pode ser alterado.";
  if (autor.perfilAcessoId === perfil.id) return "Ninguém altera o próprio perfil.";
  if (permissoesQueNaoPodeConceder(autor.permissoes, perfil.permissoes.map((p) => p.chave)).length > 0) {
    return "Este perfil tem permissões que você não possui.";
  }
  return null;
}

function validarDados(autor: AutorDaAcao, dados: DadosPerfil) {
  const nome = dados.nome.trim();
  if (nome.length < 2 || nome.length > 100) throw new ErroValidacao("Informe o nome do perfil.");
  const chaves = validarChavesDoPerfil(dados.tipo, dados.chaves); // proteção 7 + catálogo
  const faltando = permissoesQueNaoPodeConceder(autor.permissoes, chaves); // proteção 2
  if (faltando.length > 0) throw new ErroPermissao("Você não pode conceder permissões que não possui.");
  if (dados.tipo === "CLIENTE" && !dados.escopoChamadosCliente) throw new ErroValidacao("Escolha o escopo de chamados do cliente.");
  return {
    nome,
    chaves,
    // undefined = manter as filas atuais (na edição); perfil de cliente nunca tem fila.
    filas: dados.tipo !== "AGENTE" ? [] : dados.filas === undefined ? null : [...new Set(dados.filas)].sort(),
    descricao: dados.descricao?.trim() || null,
    escopo: dados.tipo === "CLIENTE" ? dados.escopoChamadosCliente : null,
  };
}

/** Filas pedidas precisam ser equipes existentes. */
async function validarFilas(filas: string[] | null): Promise<void> {
  if (!filas) return;
  if (filas.some((id) => !/^[0-9a-f-]{36}$/i.test(id))) throw new ErroValidacao("Fila inválida.");
  if ((await banco.equipe.count({ where: { id: { in: filas } } })) !== filas.length) throw new ErroValidacao("Fila inválida.");
}

function nomeRepetido(erro: unknown) {
  return erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === "P2002";
}

export async function criarPerfil(autor: AutorDaAcao, dados: DadosPerfil): Promise<string> {
  garantirPermissao(autor, "perfis.gerenciar"); // proteção 1
  const v = validarDados(autor, dados);
  await validarFilas(v.filas);
  try {
    return await banco.$transaction(async (tx) => {
      if (dados.padrao) await tx.perfilAcesso.updateMany({ where: { tipo: dados.tipo }, data: { padrao: false } });
      const perfil = await tx.perfilAcesso.create({
        data: {
          nome: v.nome,
          descricao: v.descricao,
          tipo: dados.tipo,
          escopoChamadosCliente: v.escopo,
          padrao: dados.padrao,
          permissoes: { create: v.chaves.map((chave) => ({ chave })) },
          filas: { create: (v.filas ?? []).map((equipeId) => ({ equipeId })) },
        },
      });
      await tx.historicoAcesso.create({
        data: { evento: "PERFIL_CRIADO", autorId: autor.id, perfilAlvoId: perfil.id, depois: { ...v, tipo: dados.tipo, padrao: dados.padrao } },
      });
      return perfil.id;
    });
  } catch (erro) {
    if (nomeRepetido(erro)) throw new ErroValidacao("Já existe um perfil com este nome.");
    throw erro;
  }
}

export async function atualizarPerfil(
  autor: AutorDaAcao & { perfilAcessoId?: string | null },
  id: string,
  dados: Omit<DadosPerfil, "tipo">,
): Promise<void> {
  garantirPermissao(autor, "perfis.gerenciar");
  const perfil = await banco.perfilAcesso.findUnique({ where: { id }, include: { permissoes: true, filas: true } });
  if (!perfil) throw new ErroValidacao("Perfil não encontrado.");
  const motivo = motivoParaNaoEditarPerfil(autor, perfil); // proteções 3 e 5
  if (motivo) throw new ErroPermissao(motivo);
  const v = validarDados(autor, { ...dados, tipo: perfil.tipo }); // o tipo não muda: há pessoas ligadas a ele
  await validarFilas(v.filas);

  const antes = {
    nome: perfil.nome,
    descricao: perfil.descricao,
    escopo: perfil.escopoChamadosCliente,
    padrao: perfil.padrao,
    chaves: perfil.permissoes.map((p) => p.chave).sort(),
    filas: perfil.filas.map((f) => f.equipeId).sort(),
  };
  try {
    await banco.$transaction(async (tx) => {
      if (dados.padrao && !perfil.padrao) {
        await tx.perfilAcesso.updateMany({ where: { tipo: perfil.tipo }, data: { padrao: false } });
      }
      await tx.perfilAcesso.update({
        where: { id },
        data: { nome: v.nome, descricao: v.descricao, escopoChamadosCliente: v.escopo, padrao: dados.padrao },
      });
      await tx.permissaoPerfil.deleteMany({ where: { perfilAcessoId: id } });
      await tx.permissaoPerfil.createMany({ data: v.chaves.map((chave) => ({ perfilAcessoId: id, chave })) });
      if (v.filas) {
        await tx.perfilFila.deleteMany({ where: { perfilAcessoId: id } });
        await tx.perfilFila.createMany({ data: v.filas.map((equipeId) => ({ perfilAcessoId: id, equipeId })) });
      }
      await tx.historicoAcesso.create({
        data: {
          evento: "PERFIL_ALTERADO",
          autorId: autor.id,
          perfilAlvoId: id,
          antes,
          depois: { nome: v.nome, descricao: v.descricao, escopo: v.escopo, padrao: dados.padrao, chaves: [...v.chaves].sort(), filas: v.filas ?? antes.filas },
        },
      });
    });
  } catch (erro) {
    if (nomeRepetido(erro)) throw new ErroValidacao("Já existe um perfil com este nome.");
    throw erro;
  }
}

export async function excluirPerfil(autor: AutorDaAcao & { perfilAcessoId?: string | null }, id: string): Promise<void> {
  garantirPermissao(autor, "perfis.gerenciar");
  const perfil = await banco.perfilAcesso.findUnique({ where: { id }, include: { permissoes: true } });
  if (!perfil) throw new ErroValidacao("Perfil não encontrado.");
  const motivo = motivoParaNaoEditarPerfil(autor, perfil);
  if (motivo) throw new ErroPermissao(motivo);
  // Proteção 6: em uso (inclusive por pessoas excluídas, pedidos de cargo e regras de associação) não sai.
  const [pessoas, pedidos, regras] = await Promise.all([
    banco.pessoa.count({ where: { perfilAcessoId: id } }),
    banco.pessoa.count({ where: { perfilSolicitadoId: id } }),
    banco.regraAssociacao.count({ where: { perfilAcessoId: id } }),
  ]);
  if (pessoas + pedidos + regras > 0) {
    throw new ErroValidacao("Perfil em uso: mova as pessoas (e regras de associação) para outro perfil antes de excluir.");
  }
  await banco.$transaction([
    banco.historicoAcesso.create({
      data: {
        evento: "PERFIL_EXCLUIDO",
        autorId: autor.id,
        perfilAlvoId: id,
        antes: { nome: perfil.nome, tipo: perfil.tipo, chaves: perfil.permissoes.map((p) => p.chave) },
      },
    }),
    banco.perfilAcesso.delete({ where: { id } }),
  ]);
}
