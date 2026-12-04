import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { OrigemChamado, StatusChamado, UrgenciaChamado } from "@/generated/prisma/enums";
import { banco } from "@/lib/banco";
import { STATUS } from "../regras";
import { escaparLike, ITENS_POR_PAGINA } from "@/lib/busca";
import { ErroValidacao } from "@/lib/erros";
import { type AutorDaAcao, garantirPermissao } from "@/modulos/permissoes/regras";
import { descendentes } from "../arvore";
import { type PessoaComPerfil, situacaoFila } from "../filas";
import { type ChaveColuna, type Condicao, EU, FILA_ATUAL, type Filtro, MINHAS_EQUIPES, SEM_RESPONSAVEL } from "./definicoes";
import { validarFiltro, validarOrdenacao } from "./validacao";

/**
 * Motor de consulta das visões (D-037, D-038, D-039): o filtro validado vira um `where` do Prisma montado pelo código.
 * *Eu*, *fila atual* e *minhas equipes* são resolvidos para quem está vendo.
 */

export interface ContextoVisao {
  pessoaId: string;
  /** Fila atual; null com `todasAsFilas` = sem restrição; null sem `todasAsFilas` = nenhuma fila visível. */
  filaAtualId: string | null;
  todasAsFilas: boolean;
  minhasEquipes: string[];
}

export type AutorComPerfil = AutorDaAcao & PessoaComPerfil;

export async function contextoDe(pessoa: AutorComPerfil): Promise<ContextoVisao> {
  const [fila, membros] = await Promise.all([
    situacaoFila(pessoa),
    banco.membroEquipe.findMany({ where: { pessoaId: pessoa.id }, select: { equipeId: true } }),
  ]);
  return { pessoaId: pessoa.id, filaAtualId: fila.atual?.id ?? null, todasAsFilas: fila.todas, minhasEquipes: membros.map((m) => m.equipeId) };
}

const NENHUM: Prisma.ChamadoWhereInput = { id: { in: [] } };

function inicioDoDia(data: string) {
  return new Date(`${data}T00:00:00-03:00`);
}

async function condicaoParaWhere(c: Condicao, ctx: ContextoVisao, servicos: () => Promise<{ id: string; paiId: string | null }[]>): Promise<Prisma.ChamadoWhereInput> {
  switch (c.campo) {
    case "status":
      // Status que deixou de existir (Cancelado, D-117) numa visão antiga é ignorado.
      return { status: { in: c.valores.filter((v): v is StatusChamado => (STATUS as readonly string[]).includes(v)) } };
    case "urgencia":
      return { urgencia: { in: c.valores as UrgenciaChamado[] } };
    case "origem":
      return { origem: { in: c.valores as OrigemChamado[] } };
    case "equipe": {
      if (c.valores.includes(FILA_ATUAL) && ctx.todasAsFilas) return {};
      const ids = new Set(c.valores.filter((v) => !v.startsWith("@")));
      if (c.valores.includes(FILA_ATUAL) && ctx.filaAtualId) ids.add(ctx.filaAtualId);
      if (c.valores.includes(MINHAS_EQUIPES)) ctx.minhasEquipes.forEach((e) => ids.add(e));
      return ids.size ? { equipeId: { in: [...ids] } } : NENHUM;
    }
    case "responsavel": {
      const ids = c.valores.filter((v) => !v.startsWith("@"));
      if (c.valores.includes(EU)) ids.push(ctx.pessoaId);
      const ou: Prisma.ChamadoWhereInput[] = [];
      if (ids.length) ou.push({ responsavelId: { in: ids } });
      if (c.valores.includes(SEM_RESPONSAVEL)) ou.push({ responsavelId: null });
      return ou.length ? { OR: ou } : NENHUM;
    }
    case "servico": {
      const todos = await servicos();
      const ids = new Set(c.valores);
      for (const id of c.valores) descendentes(id, todos.map((s) => ({ ...s, nome: "", ordem: 0, ativo: true }))).forEach((d) => ids.add(d));
      return { servicoId: { in: [...ids] } };
    }
    case "organizacao":
      return { organizacaoId: { in: c.valores } };
    case "solicitante":
      // Principal ou adicional (D-058): o ticket aparece para qualquer um dos solicitantes.
      return { OR: [{ solicitanteId: { in: c.valores } }, { solicitantesAdicionais: { some: { pessoaId: { in: c.valores } } } }] };
    case "tags":
      return { tags: { some: { tag: { nome: { in: c.valores } } } } };
    case "interno":
      return { interno: c.valor };
    case "aguardandoAgente":
      return c.valor ? { aguardandoAgenteDesde: { not: null } } : { aguardandoAgenteDesde: null };
    case "novoNaFila":
      return c.valor ? { novoNaFilaDesde: { not: null } } : { novoNaFilaDesde: null };
    case "agendado":
      return c.valor ? { agendadoPara: { not: null } } : { agendadoPara: null };
    case "criadoEm":
    case "atualizadoEm": {
      const intervalo: Prisma.DateTimeFilter = {};
      if (c.ultimosDias) intervalo.gte = new Date(Date.now() - c.ultimosDias * 86_400_000);
      if (c.de) intervalo.gte = inicioDoDia(c.de);
      if (c.ate) intervalo.lt = new Date(inicioDoDia(c.ate).getTime() + 86_400_000);
      return { [c.campo]: intervalo };
    }
  }
}

export async function montarWhere(filtro: Filtro, ctx: ContextoVisao): Promise<Prisma.ChamadoWhereInput> {
  let cache: { id: string; paiId: string | null }[] | null = null;
  const servicos = async () => (cache ??= await banco.servico.findMany({ select: { id: true, paiId: true } }));
  const partes = await Promise.all(filtro.condicoes.map((c) => condicaoParaWhere(c, ctx, servicos)));
  return { AND: partes };
}

/**
 * Ordenação por coluna; urgentes sempre primeiro (D-050: URGENTE vem antes no enum) e desempate pelo número.
 * Datas vazias ficam por último.
 */
export function ordenacao(coluna: ChaveColuna, desc: boolean): Prisma.ChamadoOrderByWithRelationInput[] {
  const sentido = desc ? "desc" : "asc";
  const comNulos = { sort: sentido, nulls: "last" } as const;
  const porColuna: Partial<Record<ChaveColuna, Prisma.ChamadoOrderByWithRelationInput>> = {
    numero: { numero: sentido },
    assunto: { assunto: sentido },
    status: { status: sentido },
    tipo: { tipo: sentido },
    origem: { origem: sentido },
    solicitante: { solicitante: { nome: sentido } },
    organizacao: { organizacao: { nomeFantasia: sentido } },
    responsavel: { responsavel: { nome: sentido } },
    equipe: { equipe: { nome: sentido } },
    servico: { servico: { nome: sentido } },
    criadoEm: { criadoEm: sentido },
    atualizadoEm: { atualizadoEm: sentido },
    agendadoPara: { agendadoPara: comNulos },
    aguardandoAgenteDesde: { aguardandoAgenteDesde: comNulos },
    primeiraRespostaEm: { primeiraRespostaEm: comNulos },
    resolvidoEm: { resolvidoEm: comNulos },
    fechadoEm: { fechadoEm: comNulos },
  };
  return [{ urgencia: "asc" }, porColuna[coluna] ?? { atualizadoEm: "desc" }, { numero: "desc" }];
}

const LIMITE_BUSCA = 2000;

/** Busca por número (#123 ou 123), ou palavra no assunto, solicitante ou organização, sem diferenciar acento. */
export async function whereDaBusca(busca: string | undefined): Promise<{ where: Prisma.ChamadoWhereInput; cortada: boolean }> {
  const termo = busca?.trim().slice(0, 100);
  if (!termo) return { where: {}, cortada: false };
  const numero = /^#?(\d{1,9})$/.exec(termo);
  if (numero) return { where: { numero: Number(numero[1]) }, cortada: false };
  const padrao = `%${escaparLike(termo)}%`;
  const linhas = await banco.$queryRaw<{ id: string }[]>`
    SELECT c.id FROM chamado c
    LEFT JOIN pessoa p ON p.id = c."solicitanteId"
    LEFT JOIN organizacao o ON o.id = c."organizacaoId"
    WHERE sem_acento(c.assunto) LIKE sem_acento(${padrao})
       OR sem_acento(p.nome) LIKE sem_acento(${padrao})
       OR EXISTS (
         SELECT 1 FROM chamado_solicitante cs
         JOIN pessoa ps ON ps.id = cs."pessoaId"
         WHERE cs."chamadoId" = c.id AND sem_acento(ps.nome) LIKE sem_acento(${padrao})
       )
       OR sem_acento(o."nomeFantasia") LIKE sem_acento(${padrao})
    ORDER BY c."atualizadoEm" DESC
    LIMIT ${LIMITE_BUSCA}`;
  // Busca ampla demais: avisa na tela que só os mais recentes entraram (auditoria B8).
  return { where: { id: { in: linhas.map((l) => l.id) } }, cortada: linhas.length >= LIMITE_BUSCA };
}

/** Campos lidos para a lista (todas as colunas do catálogo). */
export const SELECAO_LISTA = {
  id: true,
  numero: true,
  assunto: true,
  status: true,
  urgencia: true,
  tipo: true,
  origem: true,
  interno: true,
  criadoEm: true,
  atualizadoEm: true,
  aguardandoAgenteDesde: true,
  novoNaFilaDesde: true,
  primeiraRespostaEm: true,
  resolvidoEm: true,
  fechadoEm: true,
  versao: true,
  agendadoPara: true,
  responsavelId: true,
  solicitante: { select: { nome: true } },
  organizacao: { select: { nomeFantasia: true } },
  responsavel: { select: { nome: true } },
  equipe: { select: { nome: true } },
  servico: { select: { nome: true } },
  tags: { select: { tag: { select: { nome: true } } } },
} satisfies Prisma.ChamadoSelect;

export type LinhaLista = Prisma.ChamadoGetPayload<{ select: typeof SELECAO_LISTA }>;

async function carregarVisao(visaoId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(visaoId)) return null;
  const visao = await banco.visaoChamados.findFirst({ where: { id: visaoId, ativa: true } });
  if (!visao) return null;
  const filtro = validarFiltro(visao.filtros);
  if ("erro" in filtro) throw new ErroValidacao(`A visão "${visao.nome}" tem um filtro inválido: ${filtro.erro}`);
  return { ...visao, filtro: filtro.ok };
}

export interface OpcoesLista {
  busca?: string;
  ordenarPor?: string;
  desc?: boolean;
  pagina?: number;
}

/** Lista de uma visão (critérios 9 e 10). Ordenar pelo cabeçalho vale só para esta consulta. */
export async function listarChamadosDaVisao(autor: AutorComPerfil, visaoId: string, opcoes: OpcoesLista = {}) {
  garantirPermissao(autor, "chamados.ver_todos");
  const visao = await carregarVisao(visaoId);
  if (!visao) return null;
  const ctx = await contextoDe(autor);
  const busca = await whereDaBusca(opcoes.busca);
  const where: Prisma.ChamadoWhereInput = { AND: [await montarWhere(visao.filtro, ctx), busca.where] };
  const pedida = opcoes.ordenarPor ? validarOrdenacao(opcoes.ordenarPor) : null;
  const coluna = pedida && "ok" in pedida ? pedida.ok : (visao.ordenarPor as ChaveColuna);
  const desc = pedida && "ok" in pedida ? Boolean(opcoes.desc) : visao.ordemDescendente;
  const pagina = Math.max(1, opcoes.pagina ?? 1);
  const [total, itens] = await Promise.all([
    banco.chamado.count({ where }),
    banco.chamado.findMany({ where, orderBy: ordenacao(coluna, desc), select: SELECAO_LISTA, skip: (pagina - 1) * ITENS_POR_PAGINA, take: ITENS_POR_PAGINA }),
  ]);
  return { visao, itens, total, pagina, coluna, desc, contexto: ctx, buscaCortada: busca.cortada };
}

/** Quantos tickets cada visão ativa traz para esta pessoa (contadores do menu). */
export async function contarVisoes(autor: AutorComPerfil): Promise<Map<string, number>> {
  if (!autor.permissoes.has("chamados.ver_todos")) return new Map();
  const [visoes, ctx] = await Promise.all([banco.visaoChamados.findMany({ where: { ativa: true } }), contextoDe(autor)]);
  const contagens = await Promise.all(
    visoes.map(async (v) => {
      const filtro = validarFiltro(v.filtros);
      if ("erro" in filtro) return [v.id, 0] as const;
      return [v.id, await banco.chamado.count({ where: await montarWhere(filtro.ok, ctx) })] as const;
    }),
  );
  return new Map(contagens);
}

/** Prévia na configuração: quantos tickets o filtro traria para quem está configurando. */
export async function contarFiltro(autor: AutorComPerfil, filtroBruto: unknown): Promise<number> {
  garantirPermissao(autor, "visoes.gerenciar");
  const filtro = validarFiltro(filtroBruto);
  if ("erro" in filtro) throw new ErroValidacao(filtro.erro);
  return banco.chamado.count({ where: await montarWhere(filtro.ok, await contextoDe(autor)) });
}

/** Total de uma visão de fábrica ativa para quem está vendo (menu lateral, D-079), ou null se ela estiver desativada. */
export async function contarVisaoDeFabrica(autor: AutorComPerfil, chave: string): Promise<{ id: string; total: number } | null> {
  if (!autor.permissoes.has("chamados.ver_todos")) return null;
  const v = await banco.visaoChamados.findFirst({ where: { chaveFabrica: chave, ativa: true } });
  if (!v) return null;
  const filtro = validarFiltro(v.filtros);
  if ("erro" in filtro) return { id: v.id, total: 0 };
  return { id: v.id, total: await banco.chamado.count({ where: await montarWhere(filtro.ok, await contextoDe(autor)) }) };
}
