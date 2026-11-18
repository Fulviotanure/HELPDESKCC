/**
 * Inicialização (também em produção): cria a configuração de fábrica e o administrador inicial (D-028).
 * Idempotente: só cria o que falta e nunca altera pessoas que já existem (critério 18).
 * Única exceção: o perfil de sistema Administradores sempre recebe todo o catálogo, para que permissões novas
 * cheguem a ele.
 */
import type { PrismaClient } from "@/generated/prisma/client";
import { TODAS_PERMISSOES } from "@/modulos/permissoes/catalogo";
import {
  CLASSIFICACOES_DE_FABRICA,
  EQUIPES_DE_FABRICA,
  PERFIL_ADMINISTRADORES,
  PERFIS_DE_FABRICA,
} from "@/modulos/permissoes/fabrica";

export interface ResultadoInicializacao {
  perfisCriados: string[];
  administradorCriado: boolean;
}

export async function inicializarFabrica(
  db: PrismaClient,
  emailAdministrador: string | undefined,
): Promise<ResultadoInicializacao> {
  const perfisCriados: string[] = [];

  for (const perfil of PERFIS_DE_FABRICA) {
    const existente = await db.perfilAcesso.findUnique({ where: { nome: perfil.nome } });
    if (existente) continue;
    const criado = await db.perfilAcesso.create({
      data: {
        nome: perfil.nome,
        tipo: perfil.tipo,
        descricao: perfil.descricao,
        sistema: perfil.sistema,
        padrao: perfil.padrao,
        escopoChamadosCliente: perfil.escopoChamadosCliente,
        permissoes: { create: perfil.permissoes.map((chave) => ({ chave })) },
      },
    });
    await db.historicoAcesso.create({
      data: { evento: "PERFIL_CRIADO", perfilAlvoId: criado.id, depois: { origem: "inicializacao", ...perfil } },
    });
    perfisCriados.push(perfil.nome);
  }

  const administradores = await db.perfilAcesso.findUniqueOrThrow({ where: { nome: PERFIL_ADMINISTRADORES } });
  await db.permissaoPerfil.createMany({
    data: TODAS_PERMISSOES.map((chave) => ({ perfilAcessoId: administradores.id, chave })),
    skipDuplicates: true,
  });

  await db.equipe.createMany({ data: EQUIPES_DE_FABRICA.map((nome) => ({ nome })), skipDuplicates: true });
  await db.classificacao.createMany({
    data: CLASSIFICACOES_DE_FABRICA.map((nome) => ({ nome })),
    skipDuplicates: true,
  });

  const administradorCriado = emailAdministrador
    ? await criarAdministradorInicial(db, emailAdministrador, administradores.id)
    : false;

  return { perfisCriados, administradorCriado };
}

async function criarAdministradorInicial(db: PrismaClient, emailBruto: string, perfilId: string): Promise<boolean> {
  const email = emailBruto.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("ADMINISTRADOR_INICIAL_EMAIL inválido.");
  }
  const existente = await db.pessoa.findUnique({ where: { email } });
  if (existente) return false;

  const equipe = await db.equipe.findUnique({ where: { nome: "Administradores" } });
  const pessoa = await db.pessoa.create({
    data: {
      nome: email.split("@")[0],
      email,
      tipo: "AGENTE",
      perfilAcessoId: perfilId,
      situacaoAcesso: "ATIVA",
      ...(equipe ? { equipes: { create: { equipeId: equipe.id } } } : {}),
    },
  });
  await db.historicoAcesso.create({
    data: {
      evento: "PESSOA_PERFIL_ALTERADO",
      pessoaAlvoId: pessoa.id,
      perfilAlvoId: perfilId,
      depois: { origem: "inicializacao", perfil: PERFIL_ADMINISTRADORES, situacaoAcesso: "ATIVA" },
    },
  });
  return true;
}
