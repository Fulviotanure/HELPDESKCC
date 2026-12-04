import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { StatusChamado } from "@/generated/prisma/enums";
import { banco } from "@/lib/banco";
import { ErroPermissao } from "@/modulos/permissoes/regras";
import { lerNumeroChamado } from "./numero";
import { REGEX_UUID, ROTULO_STATUS_PORTAL, ROTULO_STATUS_PORTAL_HISTORICO } from "./regras";

/**
 * Única porta de leitura de um chamado para o cliente (critério 6). Lista fechada de campos (`select`), nunca
 * espalha o registro: nota interna, eventos internos, campos internos e chamados internos não saem daqui.
 * A posse é conferida aqui dentro (auditoria da Etapa 2, M2): solicitante (principal ou adicional), ou gestor (perfil
 * com escopo ORGANIZACAO e vínculo de gestor) da empresa do chamado. "Não existe" e "não é seu" têm a mesma resposta (null).
 */

const UUID = REGEX_UUID;

export interface ChamadoParaCliente {
  id: string;
  numero: number;
  /** Código do status: decide o que a tela oferece (responder, aprovar). O texto exibido é `status`. */
  codigoStatus: StatusChamado;
  /** Papel de quem lê: só o solicitante aprova ou recusa a solução. */
  papel: PapelDoCliente;
  assunto: string;
  descricao: string;
  status: string;
  servico: string | null;
  responsavel: string | null;
  justificativa: string | null;
  campos: { nome: string; valor: string }[];
  /** Ticket pai e filhos diretos (D-112), só os que este cliente também pode ver. */
  relacionados: { numero: number; assunto: string; status: string; relacao: "pai" | "filho" }[];
  criadoEm: Date;
  atualizadoEm: Date;
}

export type ItemLinhaDoTempoCliente =
  | { tipo: "mensagem"; id: string; texto: string; html: string | null; autor: string; daEquipe: boolean; criadoEm: Date; copiada: boolean }
  | { tipo: "status"; id: string; rotulo: string; criadoEm: Date };

/**
 * Papel do cliente no chamado (especificação 03, seção 3). SOLICITANTE é o principal ou um adicional (D-060: o papel
 * de observador foi extinto); qualquer solicitante aprova ou recusa a solução, o gestor não.
 */
export type PapelDoCliente = "SOLICITANTE" | "GESTOR";

type ClienteDoBanco = Pick<typeof banco, "pessoa" | "chamado">;

/** Permissão que deixa um agente usar o portal como solicitante (D-048). */
export const PERMISSAO_PORTAL_AGENTE = "portal.usar_como_cliente";

/**
 * Quem está no portal: empresas em que tem vínculo hoje (o acesso como solicitante adicional depende dele, auditoria
 * da fase 3, M1) e empresas em que é gestor (vazio para cliente comum e para agente).
 */
export interface PessoaDoPortal {
  id: string;
  tipo: "CLIENTE" | "AGENTE";
  empresas: string[];
  empresasGestor: string[];
  /** Cliente que é gestor de alguma empresa, mesmo vendo o portal como solicitante (D-087): mostra o seletor de visão. */
  ehGestorDeFato: boolean;
  /** Escolheu ver o portal como solicitante comum (D-087). */
  comoSolicitante: boolean;
}

/**
 * Quem pode usar o portal (D-047, D-048): cliente ativo; ou agente ativo com a permissão portal.usar_como_cliente,
 * que no portal é sempre solicitante comum (nunca gestor). null = não usa o portal.
 */
export async function pessoaDoPortal(pessoaId: string, db: Pick<typeof banco, "pessoa"> = banco): Promise<PessoaDoPortal | null> {
  if (!UUID.test(pessoaId)) return null;
  const p = await db.pessoa.findFirst({
    where: { id: pessoaId, situacaoAcesso: "ATIVA", excluidoEm: null, tipo: { in: ["CLIENTE", "AGENTE"] } },
    select: {
      tipo: true,
      portalComoSolicitante: true,
      perfilAcesso: { select: { escopoChamadosCliente: true, permissoes: { where: { chave: PERMISSAO_PORTAL_AGENTE }, select: { chave: true } } } },
      vinculos: { select: { organizacaoId: true, gestor: true } },
    },
  });
  if (!p) return null;
  if (p.tipo === "AGENTE") return p.perfilAcesso?.permissoes.length ? { id: pessoaId, tipo: "AGENTE", empresas: [], empresasGestor: [], ehGestorDeFato: false, comoSolicitante: false } : null;
  const gestorDeFato = p.perfilAcesso?.escopoChamadosCliente === "ORGANIZACAO" && p.vinculos.some((v) => v.gestor);
  // D-087: o gestor que escolheu ver como solicitante perde, no servidor, o acesso aos chamados da empresa.
  const gestor = gestorDeFato && !p.portalComoSolicitante;
  return {
    id: pessoaId,
    tipo: "CLIENTE",
    empresas: p.vinculos.map((v) => v.organizacaoId),
    empresasGestor: gestor ? p.vinculos.filter((v) => v.gestor).map((v) => v.organizacaoId) : [],
    ehGestorDeFato: gestorDeFato,
    comoSolicitante: gestorDeFato && p.portalComoSolicitante,
  };
}

/** Gestor escolhe ver o portal como gestor ou como solicitante comum (D-087). Quem não é gestor não muda nada. */
export async function escolherVisaoDoPortal(pessoaId: string, comoSolicitante: boolean, db: Pick<typeof banco, "pessoa"> = banco): Promise<void> {
  const quem = await pessoaDoPortal(pessoaId, db);
  if (!quem?.ehGestorDeFato) throw new ErroPermissao();
  await db.pessoa.update({ where: { id: pessoaId }, data: { portalComoSolicitante: comoSolicitante } });
}

/**
 * Regra única de posse do portal (D-047): quem usa o portal (`pessoaDoPortal`) e chamado público, e ela é
 * solicitante (principal ou adicional) ou gestora da empresa do chamado. Aceita a transação de quem chama, para a conferência
 * valer dentro dela. null = não vê (inclusive "não existe").
 */
export async function papelDoCliente(clienteId: string, chamadoId: string, db: ClienteDoBanco = banco): Promise<PapelDoCliente | null> {
  if (!UUID.test(clienteId) || !UUID.test(chamadoId)) return null;
  // Em sequência: dentro de uma transação, o mesmo cliente do pg não aceita consultas simultâneas.
  const quem = await pessoaDoPortal(clienteId, db);
  if (!quem) return null;
  const chamado = await db.chamado.findUnique({
    where: { id: chamadoId },
    select: { interno: true, solicitanteId: true, organizacaoId: true, solicitantesAdicionais: { where: { pessoaId: clienteId }, select: { pessoaId: true } } },
  });
  if (!chamado || chamado.interno) return null;
  if (chamado.solicitanteId === clienteId) return "SOLICITANTE";
  // D-048: o agente no portal é só solicitante comum dos chamados que ele mesmo abriu. Ser solicitante adicional de
  // chamado de cliente não o faz ver nem responder pelo caminho do cliente (auditoria da Etapa 3, M1); aliás, a
  // regra de solicitantes.ts nem deixa um agente entrar em chamado público.
  if (quem.tipo === "AGENTE") return null;
  // Solicitante adicional: só enquanto ainda tem vínculo com a empresa do chamado (quem saiu da empresa perde o acesso,
  // e uma linha que entrou sem passar por solicitantes.ts não abre chamado de outra empresa).
  const daEmpresa = chamado.organizacaoId !== null && quem.empresas.includes(chamado.organizacaoId);
  if (chamado.solicitantesAdicionais.length > 0 && daEmpresa) return "SOLICITANTE";
  return chamado.organizacaoId !== null && quem.empresasGestor.includes(chamado.organizacaoId) ? "GESTOR" : null;
}

/** O cliente pode ver este chamado? */
export async function clientePodeVer(clienteId: string, chamadoId: string): Promise<boolean> {
  return (await papelDoCliente(clienteId, chamadoId)) !== null;
}

/**
 * Número digitado na rota do portal → id do chamado, só se o cliente puder vê-lo. Número inválido, inexistente,
 * interno ou alheio dão o mesmo null.
 */
export async function chamadoDoClientePorNumero(clienteId: string, numeroBruto: string): Promise<string | null> {
  if (!/^\d{1,9}$/.test(numeroBruto)) return null;
  const chamado = await banco.chamado.findUnique({ where: { numero: Number(numeroBruto) }, select: { id: true } });
  if (!chamado) return null;
  return (await clientePodeVer(clienteId, chamado.id)) ? chamado.id : null;
}

export async function chamadoParaCliente(clienteId: string, chamadoId: string): Promise<ChamadoParaCliente | null> {
  const papel = await papelDoCliente(clienteId, chamadoId);
  if (!papel) return null;
  const c = await banco.chamado.findUnique({
    where: { id: chamadoId },
    select: {
      numero: true,
      assunto: true,
      descricao: true,
      status: true,
      justificativa: true,
      criadoEm: true,
      atualizadoEm: true,
      servico: { select: { nome: true } },
      responsavel: { select: { nome: true } },
      valores: { where: { campo: { visivelCliente: true } }, select: { valor: true, campo: { select: { nome: true } } } },
      pai: { select: { id: true, numero: true, assunto: true, status: true } },
      filhos: { orderBy: { numero: "asc" }, select: { id: true, numero: true, assunto: true, status: true } },
    },
  });
  if (!c) return null;
  // D-112: o cliente vê a ligação só com tickets que ele também pode abrir (interno ou de outra empresa não aparece).
  const candidatos = [...(c.pai ? [{ ...c.pai, relacao: "pai" as const }] : []), ...c.filhos.map((f) => ({ ...f, relacao: "filho" as const }))];
  const relacionados: ChamadoParaCliente["relacionados"] = [];
  for (const r of candidatos) {
    if (await papelDoCliente(clienteId, r.id)) relacionados.push({ numero: r.numero, assunto: r.assunto, status: ROTULO_STATUS_PORTAL[r.status], relacao: r.relacao });
  }
  return {
    id: chamadoId,
    numero: c.numero,
    codigoStatus: c.status,
    papel,
    assunto: c.assunto,
    descricao: c.descricao,
    status: ROTULO_STATUS_PORTAL[c.status],
    servico: c.servico?.nome ?? null,
    responsavel: c.responsavel?.nome ?? null,
    justificativa: c.justificativa,
    campos: c.valores.map((v) => ({ nome: v.campo.nome, valor: v.valor })),
    relacionados,
    criadoEm: c.criadoEm,
    atualizadoEm: c.atualizadoEm,
  };
}

/** Só mensagens públicas e mudanças de status (com o rótulo do portal, sem motivo nem autor do evento). */
export async function linhaDoTempoDoCliente(clienteId: string, chamadoId: string): Promise<ItemLinhaDoTempoCliente[] | null> {
  if (!(await clientePodeVer(clienteId, chamadoId))) return null;
  const [itens, chamado] = await Promise.all([
    banco.interacao.findMany({
      where: { chamadoId, OR: [{ tipo: "MENSAGEM_PUBLICA" }, { tipo: "EVENTO", evento: "STATUS_ALTERADO" }] },
      orderBy: { criadoEm: "asc" },
      select: { id: true, tipo: true, texto: true, html: true, depois: true, criadoEm: true, autorId: true, copiadaDeChamadoId: true, autor: { select: { nome: true, tipo: true } } },
    }),
    banco.chamado.findUniqueOrThrow({ where: { id: chamadoId }, select: { solicitanteId: true } }),
  ]);
  return itens.flatMap((i): ItemLinhaDoTempoCliente[] => {
    if (i.tipo === "MENSAGEM_PUBLICA") {
      return [{ tipo: "mensagem", id: i.id, texto: i.texto ?? "", html: i.html, autor: i.autor?.nome ?? "", daEquipe: i.autor?.tipo === "AGENTE" && i.autorId !== chamado.solicitanteId, criadoEm: i.criadoEm, copiada: i.copiadaDeChamadoId !== null }];
    }
    const status = (i.depois as { status?: string } | null)?.status;
    return status && status in ROTULO_STATUS_PORTAL_HISTORICO ? [{ tipo: "status", id: i.id, rotulo: ROTULO_STATUS_PORTAL_HISTORICO[status], criadoEm: i.criadoEm }] : [];
  });
}

// ─── Lista e Início do portal (especificação 03, seção 5) ──────────────────

/** Filtros de status do portal, pelos rótulos que o cliente vê. */
export const FILTROS_STATUS_PORTAL = {
  abertos: { rotulo: "Abertos", status: ["NOVO", "EM_ATENDIMENTO"] },
  aguardando: { rotulo: "Aguardando sua resposta", status: ["AGUARDANDO_CLIENTE"] },
  resolvidos: { rotulo: "Resolvidos", status: ["RESOLVIDO"] },
  fechados: { rotulo: "Fechados", status: ["FECHADO"] },
} as const satisfies Record<string, { rotulo: string; status: StatusChamado[] }>;
export type FiltroStatusPortal = keyof typeof FILTROS_STATUS_PORTAL;

export const POR_PAGINA_PORTAL = 20;
const DIAS_RESOLVIDOS_RECENTES = 30;
const ITENS_POR_BLOCO_INICIO = 10;

export interface ItemListaCliente {
  numero: number;
  assunto: string;
  servico: string | null;
  status: string;
  codigoStatus: StatusChamado;
  solicitante: string;
  atualizadoEm: Date;
}

const SELECAO_ITEM = {
  numero: true,
  assunto: true,
  status: true,
  atualizadoEm: true,
  servico: { select: { nome: true } },
  solicitante: { select: { nome: true } },
} satisfies Prisma.ChamadoSelect;

function paraItem(c: Prisma.ChamadoGetPayload<{ select: typeof SELECAO_ITEM }>): ItemListaCliente {
  return {
    numero: c.numero,
    assunto: c.assunto,
    servico: c.servico?.nome ?? null,
    status: ROTULO_STATUS_PORTAL[c.status],
    codigoStatus: c.status,
    solicitante: c.solicitante.nome,
    atualizadoEm: c.atualizadoEm,
  };
}



/**
 * Filtro de banco equivalente a `papelDoCliente` para listas: "meus" = solicitante principal ou adicional; "empresa" soma os
 * chamados das empresas em que é gestor. Nunca chamado interno.
 */
function filtroVisivel(quem: PessoaDoPortal, escopo: "meus" | "empresa"): Prisma.ChamadoWhereInput {
  // Agente no portal (D-048): só os que ele mesmo abriu.
  if (quem.tipo === "AGENTE") return { interno: false, solicitanteId: quem.id };
  const ou: Prisma.ChamadoWhereInput[] = [
    { solicitanteId: quem.id },
    // Adicional: igual a papelDoCliente, só dos chamados das empresas a que ainda está vinculado.
    { solicitantesAdicionais: { some: { pessoaId: quem.id } }, organizacaoId: { in: quem.empresas } },
  ];
  if (escopo === "empresa" && quem.empresasGestor.length) ou.push({ organizacaoId: { in: quem.empresasGestor } });
  return { interno: false, OR: ou };
}

export interface FiltrosListaCliente {
  escopo?: string;
  busca?: string;
  status?: string;
  pagina?: number;
}

export interface ListaCliente {
  itens: ItemListaCliente[];
  total: number;
  pagina: number;
  paginas: number;
  ehGestor: boolean;
  escopo: "meus" | "empresa";
}

/** Lista "Meus chamados" com busca por número/assunto, filtro de status, seletor do gestor e paginação. */
export async function listarChamadosDoCliente(clienteId: string, filtros: FiltrosListaCliente = {}): Promise<ListaCliente | null> {
  const quem = await pessoaDoPortal(clienteId);
  if (!quem) return null;
  const ehGestor = quem.empresasGestor.length > 0;
  const escopo = ehGestor && filtros.escopo === "empresa" ? "empresa" : "meus";

  const condicoes: Prisma.ChamadoWhereInput[] = [filtroVisivel(quem, escopo)];
  const filtroStatus = FILTROS_STATUS_PORTAL[filtros.status as FiltroStatusPortal];
  if (filtroStatus && Object.hasOwn(FILTROS_STATUS_PORTAL, filtros.status!)) condicoes.push({ status: { in: [...filtroStatus.status] } });
  const busca = (filtros.busca ?? "").trim().slice(0, 150);
  if (busca) {
    const numero = lerNumeroChamado(busca);
    condicoes.push(
      numero !== null && numero <= 999_999_999
        ? { OR: [{ numero }, { assunto: { contains: busca, mode: "insensitive" } }] }
        : { assunto: { contains: busca, mode: "insensitive" } },
    );
  }
  const where: Prisma.ChamadoWhereInput = { AND: condicoes };

  const total = await banco.chamado.count({ where });
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA_PORTAL));
  const pedida = Number.isSafeInteger(filtros.pagina) && filtros.pagina! > 0 ? filtros.pagina! : 1;
  const pagina = Math.min(pedida, paginas);
  const itens = await banco.chamado.findMany({
    where,
    orderBy: [{ atualizadoEm: "desc" }, { numero: "desc" }],
    skip: (pagina - 1) * POR_PAGINA_PORTAL,
    take: POR_PAGINA_PORTAL,
    select: SELECAO_ITEM,
  });
  return { itens: itens.map(paraItem), total, pagina, paginas, ehGestor, escopo };
}

export interface InicioCliente {
  aguardando: ItemListaCliente[];
  abertos: ItemListaCliente[];
  resolvidosRecentes: ItemListaCliente[];
}

/**
 * Página Início: chamados em que a pessoa é solicitante, principal ou adicional (a visão da empresa inteira fica na
 * lista). "Aguardando sua resposta" = Aguardando cliente + Resolvido à espera da aprovação dela (qualquer solicitante
 * aprova, o gestor não).
 */
export async function inicioDoCliente(clienteId: string): Promise<InicioCliente | null> {
  const quem = await pessoaDoPortal(clienteId);
  if (!quem) return null;
  const meus = filtroVisivel(quem, "meus");
  const desde = new Date(Date.now() - DIAS_RESOLVIDOS_RECENTES * 24 * 60 * 60 * 1000);
  const aguardandoMinhaAprovacao: Prisma.ChamadoWhereInput = {
    status: "RESOLVIDO",
    OR: [{ solicitanteId: clienteId }, { solicitantesAdicionais: { some: { pessoaId: clienteId } } }],
  };
  const consulta = (where: Prisma.ChamadoWhereInput) =>
    banco.chamado.findMany({
      where: { AND: [meus, where] },
      orderBy: [{ atualizadoEm: "desc" }, { numero: "desc" }],
      take: ITENS_POR_BLOCO_INICIO,
      select: SELECAO_ITEM,
    });
  const aguardando = await consulta({ OR: [{ status: "AGUARDANDO_CLIENTE" }, aguardandoMinhaAprovacao] });
  const abertos = await consulta({ status: { in: ["NOVO", "EM_ATENDIMENTO"] } });
  const resolvidosRecentes = await consulta({
    status: { in: ["RESOLVIDO", "FECHADO"] },
    atualizadoEm: { gte: desde },
    NOT: aguardandoMinhaAprovacao,
  });
  return { aguardando: aguardando.map(paraItem), abertos: abertos.map(paraItem), resolvidosRecentes: resolvidosRecentes.map(paraItem) };
}

export type FiltroInicioCliente = "todos" | "abertos" | "respondidos" | "a-avaliar" | "finalizados";

/** Abertos: com a equipe. Respondidos: a equipe respondeu e espera o cliente. A avaliar: resolvido, aguardando aprovação. Finalizados: fechado. */
const STATUS_DO_FILTRO: Record<Exclude<FiltroInicioCliente, "todos">, StatusChamado[]> = {
  abertos: ["NOVO", "EM_ATENDIMENTO"],
  respondidos: ["AGUARDANDO_CLIENTE"],
  "a-avaliar": ["RESOLVIDO"],
  finalizados: ["FECHADO"],
};
const ITENS_NO_INICIO = 50;

export interface PainelInicioCliente {
  /** Gestor vê os chamados da empresa e a coluna Solicitante (D-087); solicitante vê só os próprios. */
  daEmpresa: boolean;
  contagens: Record<FiltroInicioCliente, number>;
  itens: ItemListaCliente[];
  /** Resolvidos à espera da aprovação desta pessoa (o gestor não aprova, D-060). */
  aguardandoAprovacao: { total: number; primeiro: { numero: number; assunto: string } | null };
}

/** Início do portal (desenho Cliente): aviso de solução, filtros Todos, Abertos e Concluídos com contagem e a tabela. */
export async function painelInicioDoCliente(clienteId: string, filtro: FiltroInicioCliente = "todos"): Promise<PainelInicioCliente | null> {
  const quem = await pessoaDoPortal(clienteId);
  if (!quem) return null;
  const daEmpresa = quem.empresasGestor.length > 0;
  const visivel = filtroVisivel(quem, daEmpresa ? "empresa" : "meus");
  const contar = (filtros: Exclude<FiltroInicioCliente, "todos">) => banco.chamado.count({ where: { AND: [visivel, { status: { in: STATUS_DO_FILTRO[filtros] } }] } });
  const [todos, abertos, respondidos, aAvaliar, finalizados, itens, aguardando] = await Promise.all([
    banco.chamado.count({ where: visivel }),
    contar("abertos"),
    contar("respondidos"),
    contar("a-avaliar"),
    contar("finalizados"),
    banco.chamado.findMany({
      where: filtro === "todos" ? visivel : { AND: [visivel, { status: { in: STATUS_DO_FILTRO[filtro] } }] },
      orderBy: [{ atualizadoEm: "desc" }, { numero: "desc" }],
      take: ITENS_NO_INICIO,
      select: SELECAO_ITEM,
    }),
    banco.chamado.findMany({
      where: {
        AND: [
          visivel,
          { status: "RESOLVIDO", OR: [{ solicitanteId: clienteId }, { solicitantesAdicionais: { some: { pessoaId: clienteId } } }] },
        ],
      },
      orderBy: [{ atualizadoEm: "desc" }, { numero: "desc" }],
      select: { numero: true, assunto: true },
    }),
  ]);
  return {
    daEmpresa,
    contagens: { todos, abertos, respondidos, "a-avaliar": aAvaliar, finalizados },
    itens: itens.map(paraItem),
    aguardandoAprovacao: { total: aguardando.length, primeiro: aguardando[0] ?? null },
  };
}

/** Quantos chamados a pessoa vê no portal (a contagem ao lado de Meus chamados na barra). null = não usa o portal. */
export async function contarChamadosDoCliente(clienteId: string): Promise<number | null> {
  const quem = await pessoaDoPortal(clienteId);
  if (!quem) return null;
  return banco.chamado.count({ where: filtroVisivel(quem, quem.empresasGestor.length > 0 ? "empresa" : "meus") });
}
