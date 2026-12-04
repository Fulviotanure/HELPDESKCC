import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { OrigemChamado, StatusChamado, UrgenciaChamado } from "@/generated/prisma/enums";
import { banco } from "@/lib/banco";
import { ErroValidacao } from "@/lib/erros";
import type { ErrosCampos } from "@/lib/validacao";
import { FILA_DE_ENTRADA } from "@/modulos/permissoes/fabrica";
import { type AutorDaAcao, ErroPermissao, garantirPermissao } from "@/modulos/permissoes/regras";
import {
  ACOES_RESPOSTA,
  type AcaoResposta,
  LIMITES,
  normalizarAssunto,
  normalizarTags,
  normalizarTexto,
  normalizarValorCampo,
  ORIGENS_DO_AGENTE,
  REGEX_UUID,
  ROTULO_STATUS,
  STATUS,
  statusAberto,
  statusEncerrado,
  transicaoPermitida,
  URGENCIAS,
  validarAvaliacao,
} from "./regras";
import { papelDoCliente, pessoaDoPortal } from "./cliente";
import { AGENTE_QUE_RECEBE } from "./destinos";
import { problemaDoAgendamento } from "./agendamento";
import { filtroSolicitanteElegivel, validarSolicitantesAdicionais } from "./solicitantes";
import { type ConteudoMensagem, prepararMensagem } from "./texto-rico";

/**
 * Regras do chamado no servidor (especificação 02, seção 4; D-038, D-039). Toda alteração:
 * 1. confere a permissão; 2. trava a linha do chamado (SELECT ... FOR UPDATE) e, se a tela mandou a versão,
 * recusa versão desatualizada; 3. grava os eventos imutáveis da linha do tempo na mesma transação.
 */

type Transacao = Parameters<Parameters<typeof banco.$transaction>[0]>[0];
type DadosChamado = Prisma.ChamadoUncheckedUpdateInput;

const UUID = REGEX_UUID;
export const MENSAGEM_VERSAO = "Alguém alterou este ticket enquanto você editava. Recarregue a página e tente de novo.";
const MENSAGEM_ENCERRADO = "Ticket fechado só aceita nota interna.";
const MENSAGEM_SEM_AGENTE = "Assuma o ticket (ou defina o agente) antes de mudar o status.";

export type CodigoEvento =
  | "CHAMADO_ABERTO"
  | "STATUS_ALTERADO"
  | "RESPONSAVEL_ALTERADO"
  | "EQUIPE_ALTERADA"
  | "SERVICO_ALTERADO"
  | "URGENCIA_ALTERADA"
  | "ASSUNTO_ALTERADO"
  | "SOLICITANTE_ADICIONADO"
  | "SOLICITANTE_REMOVIDO"
  | "AGENDAMENTO_DEFINIDO"
  | "AGENDAMENTO_REMOVIDO"
  | "PAI_DEFINIDO"
  | "PAI_REMOVIDO"
  | "FILHO_ADICIONADO"
  | "FILHO_REMOVIDO"
  | "VISIBILIDADE_ALTERADA";

function exigirUuid(id: string, mensagem = "Ticket não encontrado."): void {
  if (typeof id !== "string" || !UUID.test(id)) throw new ErroValidacao(mensagem);
}

async function registrarEvento(
  tx: Transacao,
  chamadoId: string,
  autorId: string | null,
  evento: CodigoEvento,
  antes: Record<string, unknown> | null,
  depois: Record<string, unknown> | null,
) {
  await tx.interacao.create({
    data: {
      chamadoId,
      tipo: "EVENTO",
      autorId,
      evento,
      antes: (antes ?? undefined) as Prisma.InputJsonValue | undefined,
      depois: (depois ?? undefined) as Prisma.InputJsonValue | undefined,
    },
  });
}

/** Trava a linha do chamado até o fim da transação e confere a versão enviada pela tela. */
async function carregarParaAlterar(tx: Transacao, chamadoId: string, versao?: number, naoEncontrado = "Ticket não encontrado.") {
  exigirUuid(chamadoId, naoEncontrado);
  const travado = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM chamado WHERE id = ${chamadoId}::uuid FOR UPDATE`;
  if (!travado.length) throw new ErroValidacao(naoEncontrado);
  const chamado = await tx.chamado.findUniqueOrThrow({
    where: { id: chamadoId },
    include: { equipe: { select: { nome: true } }, responsavel: { select: { nome: true } } },
  });
  if (versao !== undefined && chamado.versao !== versao) throw new ErroValidacao(MENSAGEM_VERSAO);
  return chamado;
}
type ChamadoTravado = Awaited<ReturnType<typeof carregarParaAlterar>>;

async function salvar(tx: Transacao, chamadoId: string, dados: DadosChamado): Promise<number> {
  const c = await tx.chamado.update({ where: { id: chamadoId }, data: { ...dados, versao: { increment: 1 } }, select: { versao: true } });
  return c.versao;
}

/** Datas e marcadores que acompanham cada mudança de status. */
function efeitosDoStatus(atual: StatusChamado, para: StatusChamado, agora: Date): DadosChamado {
  if (atual === para) return {};
  const d: DadosChamado = { status: para };
  if (atual === "RESOLVIDO") d.resolvidoEm = null;
  if (para === "RESOLVIDO") Object.assign(d, { resolvidoEm: agora, novoNaFilaDesde: null, aguardandoAgenteDesde: null });
  if (para === "AGUARDANDO_CLIENTE") d.aguardandoAgenteDesde = null;
  // O retorno agendado acaba junto com o atendimento (D-070).
  if (para === "RESOLVIDO" || para === "FECHADO") d.agendadoPara = null;
  return d;
}

function exigirPodeResolver(c: { responsavelId: string | null; servicoId: string | null }): void {
  if (!c.responsavelId) throw new ErroValidacao("Defina o responsável antes de resolver.");
  if (!c.servicoId) throw new ErroValidacao("Defina o serviço antes de resolver.");
}

const MOTIVO_SEM_RETORNO: Partial<Record<StatusChamado, string>> = { RESOLVIDO: "ticket resolvido", FECHADO: "ticket fechado" };

async function eventoDeStatus(tx: Transacao, c: ChamadoTravado, para: StatusChamado, autorId: string | null, extra?: Record<string, unknown>) {
  if (c.status === para) return;
  await registrarEvento(tx, c.id, autorId, "STATUS_ALTERADO", { status: c.status }, { status: para, ...extra });
  // O efeito do status apaga o agendamento (efeitosDoStatus); aqui fica o registro disso no histórico.
  const motivo = MOTIVO_SEM_RETORNO[para];
  if (c.agendadoPara && motivo) await registrarEvento(tx, c.id, autorId, "AGENDAMENTO_REMOVIDO", { agendadoPara: c.agendadoPara.toISOString() }, { motivo });
}

// ─── Serviço, campos adicionais e tags ──────────────────────────────────────

/** Serviço que pode ir no chamado: ativo, sem filhos ativos e com os ancestrais ativos. */
async function servicoEscolhivel(db: Transacao | typeof banco, servicoId: string) {
  if (!UUID.test(servicoId)) return null;
  const s = await db.servico.findUnique({
    where: { id: servicoId },
    include: { filhos: { where: { ativo: true }, select: { id: true } }, pai: { include: { pai: true } } },
  });
  if (!s || !s.ativo || s.filhos.length > 0) return null;
  if (s.pai && !s.pai.ativo) return null;
  if (s.pai?.pai && !s.pai.pai.ativo) return null;
  return s;
}

/** Campos adicionais ativos do serviço e dos ancestrais (obrigatório se algum nível exigir). */
async function camposDoServico(db: Transacao | typeof banco, servico: { id: string; paiId: string | null; pai: { paiId: string | null } | null }) {
  const ids = [servico.id, servico.paiId, servico.pai?.paiId].filter((x): x is string => Boolean(x));
  const ligacoes = await db.servicoCampo.findMany({
    where: { servicoId: { in: ids }, campo: { ativo: true } },
    include: { campo: true },
    orderBy: { ordem: "asc" },
  });
  const porCampo = new Map<string, { campo: (typeof ligacoes)[number]["campo"]; obrigatorio: boolean }>();
  for (const l of ligacoes) {
    const atual = porCampo.get(l.campoId);
    porCampo.set(l.campoId, { campo: l.campo, obrigatorio: Boolean(atual?.obrigatorio || l.obrigatorio) });
  }
  return [...porCampo.values()];
}

type ValoresCampos = Record<string, string>;

function validarCampos(
  definicoes: Awaited<ReturnType<typeof camposDoServico>>,
  valores: ValoresCampos,
  erros: ErrosCampos,
): { campoId: string; valor: string }[] {
  const conhecidos = new Map(definicoes.map((d) => [d.campo.id, d]));
  if (Object.keys(valores).some((id) => !conhecidos.has(id))) erros.campos = "Campo adicional que não pertence a este serviço.";
  const saida: { campoId: string; valor: string }[] = [];
  for (const d of definicoes) {
    const bruto = valores[d.campo.id]?.trim() ?? "";
    if (!bruto) {
      if (d.obrigatorio) erros[`campo_${d.campo.id}`] = "Campo obrigatório.";
      continue;
    }
    const valor = normalizarValorCampo(d.campo.tipo, bruto, d.campo.opcoes);
    if (valor === null) erros[`campo_${d.campo.id}`] = "Valor inválido.";
    else saida.push({ campoId: d.campo.id, valor });
  }
  return saida;
}

async function idsDeTags(tx: Transacao, nomes: string[]): Promise<string[]> {
  const ids: string[] = [];
  for (const nome of nomes) ids.push((await tx.tag.upsert({ where: { nome }, create: { nome }, update: {}, select: { id: true } })).id);
  return ids;
}

// Quem pode ser solicitante além do principal: solicitantes.ts (regra única, D-058 e D-060).

// ─── Abertura pelo agente ───────────────────────────────────────────────────

export interface DadosAbertura {
  /** Ignorado com `paraMim`. */
  solicitanteId?: string;
  organizacaoId?: string | null;
  /** D-119: opcional na abertura (a tela só pede assunto e descrição); o serviço é definido no ticket, antes de resolver. */
  servicoId?: string | null;
  /** D-119: "abrir como agente": o solicitante é quem está logado e o ticket é interno. */
  paraMim?: boolean;
  urgencia?: string;
  assunto: string;
  descricao: string;
  /** D-109: a tela não manda; vazio = INTERNO ("Sistema"). EMAIL/WHATSAPP só pela entrada automática desses canais. */
  origem?: string;
  /** Ticket interno só pela marcação explícita (a origem não decide mais). */
  interno?: boolean;
  tags?: string[];
  /** Solicitantes além do principal (D-058). Como adicionar pela tela do ticket, exige também chamados.ver_todos (D-067). */
  solicitantesAdicionaisIds?: string[];
  campos?: ValoresCampos;
  /** D-112: o novo ticket nasce filho (ou pai) de outro, levando as interações escolhidas. Exige chamados.ver_todos. */
  vinculo?: VinculoNaAbertura;
  /** Só pelo servidor (criarRelacionado): fila e agente já definidos, no lugar da fila de entrada. */
  destino?: Destino & { aceitarForaDaFila?: boolean };
}

export type ResultadoAbertura = { id: string; numero: number } | { erros: ErrosCampos };

/** Abertura pelo agente no sistema (D-109: origem "Sistema"; interno se marcado). Entra na fila de entrada (D-038). */
export async function abrirChamado(autor: AutorDaAcao, dados: DadosAbertura): Promise<ResultadoAbertura> {
  garantirPermissao(autor, "chamados.editar");
  // Acrescentar solicitante dá acesso de cliente ao ticket no portal: a mesma exigência de adicionarSolicitante (auditoria da fase 5, M1).
  if ((dados.solicitantesAdicionaisIds ?? []).length > 0) garantirPermissao(autor, "chamados.ver_todos");
  const erros: ErrosCampos = {};

  const assunto = normalizarAssunto(dados.assunto ?? "");
  if (!assunto) erros.assunto = `O assunto precisa ter de ${LIMITES.assuntoMin} a ${LIMITES.assuntoMax} caracteres.`;
  const descricao = normalizarTexto(dados.descricao ?? "", LIMITES.descricaoMax);
  if (!descricao) erros.descricao = `Descreva o pedido (até ${LIMITES.descricaoMax} caracteres).`;
  const urgencia = (dados.urgencia || "NORMAL") as UrgenciaChamado;
  if (!URGENCIAS.includes(urgencia)) erros.urgencia = "Urgência inválida.";
  const origem = (dados.origem || "INTERNO") as OrigemChamado;
  if (!(ORIGENS_DO_AGENTE as readonly string[]).includes(origem)) erros.origem = "Origem inválida.";
  const paraMim = dados.paraMim === true;
  const interno = paraMim || dados.interno === true;
  const solicitanteId = paraMim ? autor.id : (dados.solicitanteId ?? "");
  const tags = normalizarTags(dados.tags ?? []);
  if ("erro" in tags) erros.tags = tags.erro;

  // Solicitante e organização
  let organizacaoId: string | null = null;
  const solicitante = UUID.test(solicitanteId)
    ? await banco.pessoa.findFirst({
        where: { id: solicitanteId, excluidoEm: null },
        include: { vinculos: { where: { organizacao: { excluidoEm: null } }, select: { organizacaoId: true } } },
      })
    : null;
  if (!solicitante || !solicitante.tipo) {
    erros.solicitanteId = "Escolha o solicitante.";
  } else if (["BLOQUEADA", "RECUSADA", "AGUARDANDO_APROVACAO", "PRIMEIRO_ACESSO"].includes(solicitante.situacaoAcesso)) {
    erros.solicitanteId = "Este solicitante está bloqueado ou com o acesso pendente.";
  } else if (solicitante.tipo === "AGENTE" && !interno) {
    erros.solicitanteId = "Agente só é solicitante de chamado interno.";
  } else {
    const vinculadas = solicitante.vinculos.map((v) => v.organizacaoId);
    const pedida = dados.organizacaoId || null;
    if (pedida) {
      if (solicitante.tipo === "CLIENTE" && !vinculadas.includes(pedida)) erros.organizacaoId = "O solicitante não está vinculado a esta empresa.";
      else if (!UUID.test(pedida) || !(await banco.organizacao.findFirst({ where: { id: pedida, tipo: "EMPRESA", excluidoEm: null } }))) erros.organizacaoId = "Empresa inválida.";
      else organizacaoId = pedida;
    } else if (solicitante.tipo === "AGENTE") {
      if (vinculadas.length === 1) organizacaoId = vinculadas[0]; // a empresa dos agentes (D-042)
    } else {
      if (vinculadas.length === 1) organizacaoId = vinculadas[0];
      else erros.organizacaoId = vinculadas.length ? "Escolha a empresa do solicitante." : "O solicitante não está vinculado a nenhuma empresa.";
    }
  }

  // Serviço e campos adicionais: opcionais na abertura (D-119); se vierem, valem as regras do catálogo.
  const servico = dados.servicoId ? await servicoEscolhivel(banco, dados.servicoId) : null;
  let valores: { campoId: string; valor: string }[] = [];
  if (dados.servicoId && !servico) erros.servicoId = "Escolha um serviço do catálogo.";
  else if (servico) valores = validarCampos(await camposDoServico(banco, servico), dados.campos ?? {}, erros);

  const adicionais = solicitante
    ? await validarSolicitantesAdicionais(dados.solicitantesAdicionaisIds ?? [], { principalId: solicitante.id, organizacaoId, interno }, erros)
    : [];
  const vinculo = dados.vinculo ? await prepararVinculo(autor, dados.vinculo, erros) : null;
  let destino: Awaited<ReturnType<typeof validarDestino>> | null = null;
  if (dados.destino) {
    try {
      destino = await validarDestino(dados.destino, dados.destino.aceitarForaDaFila === true);
    } catch (erro) {
      if (!(erro instanceof ErroValidacao)) throw erro;
      erros.destino = erro.message;
    }
  }
  if (Object.keys(erros).length || !solicitante || !assunto || !descricao || "erro" in tags) return { erros };

  const fila = destino?.equipe ?? (await banco.equipe.findUnique({ where: { nome: FILA_DE_ENTRADA } }));
  if (!fila) throw new Error(`Fila de entrada "${FILA_DE_ENTRADA}" não existe: rode banco:inicializar.`);
  const agora = new Date();

  const chamado = await banco.$transaction(async (tx) => {
    const tagIds = await idsDeTags(tx, tags.tags);
    const criado = await tx.chamado.create({
      data: {
        solicitanteId: solicitante.id,
        organizacaoId,
        equipeId: fila.id,
        servicoId: servico?.id ?? null,
        urgencia,
        assunto,
        descricao,
        origem,
        interno,
        novoNaFilaDesde: agora,
        criadoPorId: autor.id,
        criadoEm: agora,
        tags: { create: tagIds.map((tagId) => ({ tagId })) },
        solicitantesAdicionais: { create: adicionais.map((pessoaId) => ({ pessoaId })) },
        valores: { create: valores },
      },
      select: { id: true, numero: true },
    });
    await registrarEvento(tx, criado.id, autor.id, "CHAMADO_ABERTO", null, {
      equipe: fila.nome,
      origem,
      servico: servico?.nome ?? null,
      urgencia,
      interno,
    });
    // Com agente definido (criarRelacionado), atribui como o encaminhar: eventos de agente e status, Em atendimento.
    if (destino?.responsavelId) await atribuir(tx, await carregarParaAlterar(tx, criado.id), fila.id, fila.nome, destino.responsavelId, autor.id);
    if (vinculo) await aplicarVinculo(tx, autor.id, criado, { organizacaoId, interno }, vinculo);
    return criado;
  });
  return chamado;
}

// ─── Ações do cliente no portal (especificação 03, seção 4; D-047) ─────────

export interface DadosAberturaCliente {
  organizacaoId?: string | null;
  servicoId: string;
  assunto: string;
  descricao: string;
  campos?: ValoresCampos;
}

/** Janela em que um segundo envio idêntico do mesmo cliente devolve o chamado já criado (envio duplo). */
export const JANELA_ENVIO_DUPLO_MS = 10_000;

/**
 * Abertura pelo portal. Solicitante = o próprio cliente; origem PORTAL; nunca interno. Só lê os campos desta lista:
 * tags, solicitantes adicionais, equipe, responsável e interno não existem aqui. Campos adicionais: só os visíveis ao cliente
 * (os internos o N1 completa depois). Entra na fila de entrada como Novo e "aguardando agente" (a descrição é do
 * cliente).
 */
export async function abrirChamadoPeloCliente(clienteId: string, dados: DadosAberturaCliente): Promise<ResultadoAbertura> {
  exigirUuid(clienteId, "Acesso negado.");
  // Cliente ativo ou agente com portal.usar_como_cliente (D-048).
  if (!(await pessoaDoPortal(clienteId))) throw new ErroPermissao();
  const cliente = await banco.pessoa.findUniqueOrThrow({
    where: { id: clienteId },
    include: { vinculos: { where: { organizacao: { excluidoEm: null } }, select: { organizacaoId: true } } },
  });

  const erros: ErrosCampos = {};
  const assunto = normalizarAssunto(dados.assunto ?? "");
  if (!assunto) erros.assunto = `O assunto precisa ter de ${LIMITES.assuntoMin} a ${LIMITES.assuntoMax} caracteres.`;
  const descricao = normalizarTexto(dados.descricao ?? "", LIMITES.descricaoMax);
  if (!descricao) erros.descricao = `Descreva o pedido (até ${LIMITES.descricaoMax} caracteres).`;
  // D-050: o cliente não escolhe urgência; quem marca urgente é o agente.
  const urgencia: UrgenciaChamado = "NORMAL";

  const vinculadas = cliente.vinculos.map((v) => v.organizacaoId);
  let organizacaoId: string | null = null;
  const pedida = dados.organizacaoId || null;
  if (pedida) {
    if (!vinculadas.includes(pedida)) erros.organizacaoId = "Escolha uma das suas empresas.";
    else organizacaoId = pedida;
  } else if (vinculadas.length === 1) {
    organizacaoId = vinculadas[0];
  } else {
    erros.organizacaoId = vinculadas.length ? "Escolha a empresa." : "Seu cadastro não está ligado a nenhuma empresa. Fale com o suporte.";
  }

  const servico = await servicoEscolhivel(banco, dados.servicoId ?? "");
  let valores: { campoId: string; valor: string }[] = [];
  if (!servico) erros.servicoId = "Escolha um serviço.";
  else {
    const visiveis = (await camposDoServico(banco, servico)).filter((d) => d.campo.visivelCliente);
    valores = validarCampos(visiveis, dados.campos ?? {}, erros);
  }
  if (Object.keys(erros).length || !servico || !assunto || !descricao) return { erros };

  const fila = await banco.equipe.findUnique({ where: { nome: FILA_DE_ENTRADA } });
  if (!fila) throw new Error(`Fila de entrada "${FILA_DE_ENTRADA}" não existe: rode banco:inicializar.`);

  return banco.$transaction(async (tx) => {
    // Serializa as aberturas do mesmo cliente: dois cliques simultâneos não passam juntos pela conferência abaixo.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${clienteId}))`;
    const agora = new Date();
    const repetido = await tx.chamado.findFirst({
      where: {
        solicitanteId: clienteId,
        origem: "PORTAL",
        assunto,
        descricao,
        servicoId: servico.id,
        criadoEm: { gte: new Date(agora.getTime() - JANELA_ENVIO_DUPLO_MS) },
      },
      select: { id: true, numero: true },
    });
    if (repetido) return repetido;
    const criado = await tx.chamado.create({
      data: {
        solicitanteId: clienteId,
        organizacaoId,
        equipeId: fila.id,
        servicoId: servico.id,
        urgencia,
        assunto,
        descricao,
        origem: "PORTAL",
        interno: false,
        novoNaFilaDesde: agora,
        aguardandoAgenteDesde: agora,
        criadoPorId: clienteId,
        criadoEm: agora,
        valores: { create: valores },
      },
      select: { id: true, numero: true },
    });
    await registrarEvento(tx, criado.id, clienteId, "CHAMADO_ABERTO", null, {
      equipe: fila.nome,
      origem: "PORTAL",
      servico: servico.nome,
      urgencia,
      interno: false,
    });
    return criado;
  });
}

const MENSAGEM_SO_SOLICITANTE = "Só os solicitantes do chamado podem aprovar ou recusar a solução.";
const MENSAGEM_NAO_RESOLVIDO = "Este chamado não está mais aguardando aprovação. Recarregue a página.";
/** No portal o nome é "chamado" (D-013, D-017); "não existe" e "não é seu" dão a mesma resposta. */
const NAO_ENCONTRADO_CLIENTE = "Chamado não encontrado.";

/** Trava o chamado e confere que o cliente é um dos solicitantes (D-060) e que está Resolvido. */
async function carregarParaDecisaoDoCliente(tx: Transacao, clienteId: string, chamadoId: string) {
  exigirUuid(clienteId, NAO_ENCONTRADO_CLIENTE);
  const c = await carregarParaAlterar(tx, chamadoId, undefined, NAO_ENCONTRADO_CLIENTE);
  const papel = await papelDoCliente(clienteId, c.id, tx);
  if (!papel) throw new ErroValidacao(NAO_ENCONTRADO_CLIENTE);
  if (papel !== "SOLICITANTE") throw new ErroValidacao(MENSAGEM_SO_SOLICITANTE);
  if (c.status !== "RESOLVIDO") throw new ErroValidacao(MENSAGEM_NAO_RESOLVIDO);
  return c;
}

/** "Aprovar solução e encerrar": qualquer solicitante, só em Resolvido → Fechado, com avaliação (D-049, D-060). */
export async function aprovarSolucao(clienteId: string, chamadoId: string, notaBruta: unknown, comentarioBruto?: string | null): Promise<void> {
  const { nota, comentario } = validarAvaliacao(notaBruta, comentarioBruto);
  await banco.$transaction(async (tx) => {
    const c = await carregarParaDecisaoDoCliente(tx, clienteId, chamadoId);
    const agora = new Date();
    await eventoDeStatus(tx, c, "FECHADO", clienteId, { motivo: "Solução aprovada pelo cliente", nota });
    await salvar(tx, c.id, {
      ...efeitosDoStatus(c.status, "FECHADO", agora),
      resolvidoEm: c.resolvidoEm,
      fechadoEm: agora,
      avaliacaoNota: nota,
      avaliacaoComentario: comentario,
      avaliadoEm: agora,
    });
  });
}

/** "Não resolvido": qualquer solicitante, só em Resolvido; o comentário vira mensagem pública e o chamado reabre. */
export async function recusarSolucao(clienteId: string, chamadoId: string, comentarioBruto: string): Promise<void> {
  const texto = normalizarTexto(comentarioBruto ?? "");
  if (!texto) throw new ErroValidacao(`Conte o que ainda não foi resolvido (até ${LIMITES.mensagemMax} caracteres).`);
  await banco.$transaction(async (tx) => {
    const c = await carregarParaDecisaoDoCliente(tx, clienteId, chamadoId);
    const agora = new Date();
    await tx.interacao.create({ data: { chamadoId: c.id, tipo: "MENSAGEM_PUBLICA", autorId: clienteId, texto, origem: "PORTAL", criadoEm: agora } });
    await eventoDeStatus(tx, c, "EM_ATENDIMENTO", clienteId, { motivo: "Cliente informou que não foi resolvido" });
    await salvar(tx, c.id, { ...efeitosDoStatus(c.status, "EM_ATENDIMENTO", agora), aguardandoAgenteDesde: agora });
  });
}

// ─── Mensagens e notas ──────────────────────────────────────────────────────

/** Resposta pública do agente (seção 4). Não envia e-mail nesta etapa (Etapa 4). */
export async function responder(
  autor: AutorDaAcao,
  chamadoId: string,
  conteudo: ConteudoMensagem,
  acao: AcaoResposta = "RESPONDER",
  versao?: number,
): Promise<{ versao: number }> {
  garantirPermissao(autor, "chamados.editar");
  const mensagem = prepararMensagem(conteudo);
  if (!mensagem) throw new ErroValidacao(`Escreva a resposta (até ${LIMITES.mensagemMax} caracteres).`);
  if (!Object.hasOwn(ACOES_RESPOSTA, acao)) throw new ErroValidacao("Ação inválida.");
  const para: StatusChamado = ACOES_RESPOSTA[acao];

  return banco.$transaction(async (tx) => {
    const c = await carregarParaAlterar(tx, chamadoId, versao);
    if (statusEncerrado(c.status)) throw new ErroValidacao(MENSAGEM_ENCERRADO);
    if (para !== c.status && !transicaoPermitida(c.status, para)) {
      throw new ErroValidacao(`Não é possível passar de "${ROTULO_STATUS[c.status]}" para "${ROTULO_STATUS[para]}".`);
    }
    // D-079: quem responde ticket sem agente assume o ticket (sem agente ele seria sempre Novo).
    const assumeAgora = !c.responsavelId;
    if (para === "RESOLVIDO") exigirPodeResolver(assumeAgora ? { ...c, responsavelId: autor.id } : c);
    const agora = new Date();
    await tx.interacao.create({ data: { chamadoId: c.id, tipo: "MENSAGEM_PUBLICA", autorId: autor.id, ...mensagem, origem: "INTERNO", criadoEm: agora } });
    if (assumeAgora) {
      const eu = await tx.pessoa.findUniqueOrThrow({ where: { id: autor.id }, select: { nome: true } });
      await registrarEvento(tx, c.id, autor.id, "RESPONSAVEL_ALTERADO", { responsavel: null }, { responsavel: eu.nome });
    }
    const dados: DadosChamado = {
      primeiraRespostaEm: c.primeiraRespostaEm ?? agora,
      novoNaFilaDesde: null,
      ...(assumeAgora ? { responsavelId: autor.id } : {}),
      ...(!c.responsavelId || c.responsavelId === autor.id ? { aguardandoAgenteDesde: null } : {}),
      ...efeitosDoStatus(c.status, para, agora),
    };
    await eventoDeStatus(tx, c, para, autor.id);
    return { versao: await salvar(tx, c.id, dados) };
  });
}

export async function registrarNotaInterna(autor: AutorDaAcao, chamadoId: string, conteudo: ConteudoMensagem): Promise<void> {
  garantirPermissao(autor, "chamados.editar");
  const mensagem = prepararMensagem(conteudo);
  if (!mensagem) throw new ErroValidacao(`Escreva a nota (até ${LIMITES.mensagemMax} caracteres).`);
  exigirUuid(chamadoId);
  await banco.$transaction(async (tx) => {
    const existe = await tx.chamado.findUnique({ where: { id: chamadoId }, select: { id: true, status: true, responsavelId: true } });
    if (!existe) throw new ErroValidacao("Ticket não encontrado.");
    await tx.interacao.create({ data: { chamadoId, tipo: "NOTA_INTERNA", autorId: autor.id, ...mensagem, origem: "INTERNO" } });
    // Ticket Novo sem agente: a nota atribui a quem escreveu (e aí a versão muda, porque o ticket mudou).
    if (existe.status === "NOVO" && !existe.responsavelId) {
      const c = await carregarParaAlterar(tx, chamadoId);
      await salvar(tx, c.id, await assumirNaInteracao(tx, c, autor.id));
      return;
    }
    // Atualiza "última atualização" sem mudar a versão: nota não conflita com a edição dos campos.
    await tx.chamado.update({ where: { id: chamadoId }, data: { atualizadoEm: new Date() } });
  });
}

/** Só o autor edita a nota; com comentarios.editar_de_outros, qualquer uma (D-012). Guarda o texto anterior. */
export async function editarNotaInterna(autor: AutorDaAcao, interacaoId: string, textoBruto: string): Promise<void> {
  garantirPermissao(autor, "chamados.editar");
  const texto = normalizarTexto(textoBruto ?? "");
  if (!texto) throw new ErroValidacao(`Escreva a nota (até ${LIMITES.mensagemMax} caracteres).`);
  exigirUuid(interacaoId, "Nota não encontrada.");
  await banco.$transaction(async (tx) => {
    // Trava a nota: duas edições ao mesmo tempo não perdem a versão intermediária (auditoria B1).
    await tx.$queryRaw`SELECT id FROM interacao WHERE id = ${interacaoId}::uuid FOR UPDATE`;
    const nota = await tx.interacao.findUnique({ where: { id: interacaoId } });
    if (!nota || nota.tipo !== "NOTA_INTERNA") throw new ErroValidacao("Nota não encontrada.");
    if (nota.autorId !== autor.id && !autor.permissoes.has("comentarios.editar_de_outros")) {
      throw new ErroPermissao("Só quem escreveu edita esta nota.");
    }
    if (nota.texto === texto) return;
    await tx.interacaoVersao.create({ data: { interacaoId, textoAnterior: nota.texto ?? "", editadoPorId: autor.id } });
    // A edição é em texto puro: a versão formatada antiga deixa de valer (o texto anterior fica guardado).
    await tx.interacao.update({ where: { id: interacaoId }, data: { texto, html: null, editadoEm: new Date() } });
  });
}

/**
 * Mensagem pública do cliente (usada pelo portal na Etapa 3 e pelo e-mail na Etapa 4). Só um solicitante (o
 * principal ou um adicional) ou o gestor da empresa, em chamado público e não encerrado. Marca "aguardando agente" e reabre o que estava aguardando ou
 * resolvido.
 */
export async function registrarMensagemDoCliente(clienteId: string, chamadoId: string, textoBruto: string): Promise<void> {
  const texto = normalizarTexto(textoBruto ?? "");
  if (!texto) throw new ErroValidacao(`Escreva a mensagem (até ${LIMITES.mensagemMax} caracteres).`);
  exigirUuid(clienteId, NAO_ENCONTRADO_CLIENTE);
  await banco.$transaction(async (tx) => {
    const c = await carregarParaAlterar(tx, chamadoId, undefined, NAO_ENCONTRADO_CLIENTE);
    // Regra única de posse do portal (D-047): solicitante (principal ou adicional) ou gestor da empresa.
    // Mesma resposta para "não existe" e "não é seu": não revela chamados de outros.
    if (!(await papelDoCliente(clienteId, c.id, tx))) throw new ErroValidacao(NAO_ENCONTRADO_CLIENTE);
    if (statusEncerrado(c.status)) throw new ErroValidacao("Este chamado já foi encerrado. Abra um novo chamado.");
    const agora = new Date();
    await tx.interacao.create({ data: { chamadoId: c.id, tipo: "MENSAGEM_PUBLICA", autorId: clienteId, texto, origem: "PORTAL", criadoEm: agora } });
    const para: StatusChamado = c.status === "AGUARDANDO_CLIENTE" || c.status === "RESOLVIDO" ? "EM_ATENDIMENTO" : c.status;
    await eventoDeStatus(tx, c, para, clienteId);
    await salvar(tx, c.id, { aguardandoAgenteDesde: c.aguardandoAgenteDesde ?? agora, ...efeitosDoStatus(c.status, para, agora) });
  });
}

// ─── Atribuição e encaminhamento (D-038, D-039) ─────────────────────────────

/** Responsável = eu; mantém a fila. Fica em "aguardando agente" até o agente responder. */
export async function assumir(autor: AutorDaAcao, chamadoId: string, versao?: number): Promise<{ versao: number }> {
  garantirPermissao(autor, "chamados.editar");
  return banco.$transaction(async (tx) => {
    const c = await carregarParaAlterar(tx, chamadoId, versao);
    if (!statusAberto(c.status)) throw new ErroValidacao("Só tickets abertos podem ser assumidos.");
    if (c.responsavelId === autor.id) return { versao: c.versao };
    return { versao: await atribuir(tx, c, c.equipeId, c.equipe.nome, autor.id, autor.id) };
  });
}

export interface Destino {
  equipeId: string;
  /** Vazio = só a fila: o ticket vai para "Novos" dela sem responsável. */
  responsavelId?: string | null;
}

/** Encaminha para uma fila ou para uma pessoa dessa fila (seletor agrupado por fila). */
/**
 * Fila ativa e, se houver, agente que pode receber tickets (`AGENTE_QUE_RECEBE`, D-123) membro dela. `aceitarForaDaFila`
 * (só para manter o agente que o ticket de origem já tem, D-118) dispensa ser membro, mas não poder receber.
 */
async function validarDestino(destino: Destino, aceitarForaDaFila = false): Promise<{ equipe: { id: string; nome: string }; responsavelId: string | null }> {
  exigirUuid(destino.equipeId, "Fila inválida.");
  const equipe = await banco.equipe.findFirst({ where: { id: destino.equipeId, ativa: true }, select: { id: true, nome: true } });
  if (!equipe) throw new ErroValidacao("Fila inválida.");
  const responsavelId = destino.responsavelId || null;
  if (responsavelId) {
    exigirUuid(responsavelId, "Responsável inválido.");
    const agente = AGENTE_QUE_RECEBE;
    const ok = aceitarForaDaFila
      ? await banco.pessoa.findFirst({ where: { id: responsavelId, ...agente } })
      : await banco.membroEquipe.findFirst({ where: { equipeId: equipe.id, pessoaId: responsavelId, pessoa: agente } });
    if (!ok) throw new ErroValidacao("O responsável precisa ser um agente ativo desta fila.");
  }
  return { equipe, responsavelId };
}

export async function encaminhar(autor: AutorDaAcao, chamadoId: string, destino: Destino, versao?: number): Promise<{ versao: number }> {
  garantirPermissao(autor, "chamados.editar");
  const { equipe, responsavelId } = await validarDestino(destino);

  return banco.$transaction(async (tx) => {
    const c = await carregarParaAlterar(tx, chamadoId, versao);
    if (!statusAberto(c.status)) throw new ErroValidacao("Só tickets abertos podem ser encaminhados.");
    if (!responsavelId) {
      // Só a fila: volta a "Novos" daquela fila, sem responsável (mesmo que alguém já tivesse atendido).
      const agora = new Date();
      if (c.equipeId !== equipe.id) await registrarEvento(tx, c.id, autor.id, "EQUIPE_ALTERADA", { equipe: c.equipe.nome }, { equipe: equipe.nome });
      if (c.responsavelId) await registrarEvento(tx, c.id, autor.id, "RESPONSAVEL_ALTERADO", { responsavel: c.responsavel?.nome }, { responsavel: null });
      // Sem agente não há quem avisar: o retorno agendado sai junto (D-070).
      if (c.agendadoPara) await registrarEvento(tx, c.id, autor.id, "AGENDAMENTO_REMOVIDO", { agendadoPara: c.agendadoPara.toISOString() }, { motivo: "ticket sem agente" });
      // D-079: sem agente, o ticket volta a Novo (o cliente que esperava resposta continua na fila como novo).
      if (c.status !== "NOVO") await registrarEvento(tx, c.id, autor.id, "STATUS_ALTERADO", { status: c.status }, { status: "NOVO", motivo: "ticket sem agente" });
      return {
        versao: await salvar(tx, c.id, { equipeId: equipe.id, responsavelId: null, novoNaFilaDesde: agora, agendadoPara: null, status: "NOVO", aguardandoAgenteDesde: null }),
      };
    }
    return { versao: await atribuir(tx, c, equipe.id, equipe.nome, responsavelId, autor.id) };
  });
}

/** Define fila e responsável. Fila nova → "Novos" dela; responsável novo → "aguardando agente" (D-039). */
async function atribuir(tx: Transacao, c: ChamadoTravado, equipeId: string, equipeNome: string, responsavelId: string, autorId: string): Promise<number> {
  const agora = new Date();
  const dados: DadosChamado = { equipeId, responsavelId };
  if (c.equipeId !== equipeId) {
    dados.novoNaFilaDesde = agora;
    await registrarEvento(tx, c.id, autorId, "EQUIPE_ALTERADA", { equipe: c.equipe.nome }, { equipe: equipeNome });
  }
  if (c.responsavelId !== responsavelId) {
    const pessoa = await tx.pessoa.findUniqueOrThrow({ where: { id: responsavelId }, select: { nome: true } });
    await registrarEvento(tx, c.id, autorId, "RESPONSAVEL_ALTERADO", { responsavel: c.responsavel?.nome ?? null }, { responsavel: pessoa.nome });
    const para: StatusChamado = c.status === "NOVO" ? "EM_ATENDIMENTO" : c.status;
    Object.assign(dados, efeitosDoStatus(c.status, para, agora));
    if (para === "EM_ATENDIMENTO") dados.aguardandoAgenteDesde = agora;
    await eventoDeStatus(tx, c, para, autorId);
  }
  return salvar(tx, c.id, dados);
}

/**
 * Regra do usuário (03/12/2026): qualquer interação de um agente com um ticket Novo e sem agente atribui o ticket a ele
 * (vai para Em atendimento). Registra os eventos e devolve o que gravar junto com a própria ação. Fora disso, nada muda.
 */
async function assumirNaInteracao(tx: Transacao, c: ChamadoTravado, autorId: string): Promise<DadosChamado> {
  if (c.responsavelId || c.status !== "NOVO") return {};
  const agora = new Date();
  const eu = await tx.pessoa.findUniqueOrThrow({ where: { id: autorId }, select: { nome: true } });
  await registrarEvento(tx, c.id, autorId, "RESPONSAVEL_ALTERADO", { responsavel: null }, { responsavel: eu.nome });
  await eventoDeStatus(tx, c, "EM_ATENDIMENTO", autorId);
  return { responsavelId: autorId, ...efeitosDoStatus(c.status, "EM_ATENDIMENTO", agora), aguardandoAgenteDesde: c.aguardandoAgenteDesde ?? agora };
}

// ─── Status ─────────────────────────────────────────────────────────────────

export async function alterarStatus(
  autor: AutorDaAcao,
  chamadoId: string,
  para: StatusChamado,
  opcoes: { versao?: number } = {},
): Promise<{ versao: number }> {
  garantirPermissao(autor, "chamados.editar");
  if (!(STATUS as readonly string[]).includes(para)) throw new ErroValidacao("Status inválido.");

  return banco.$transaction(async (tx) => {
    const c = await carregarParaAlterar(tx, chamadoId, opcoes.versao);
    if (c.status === para) return { versao: c.versao };
    // D-079: ticket sem agente é sempre Novo; o status só muda depois que alguém assume.
    if (!c.responsavelId) throw new ErroValidacao(MENSAGEM_SEM_AGENTE);
    if (!transicaoPermitida(c.status, para)) {
      throw new ErroValidacao(`Não é possível passar de "${ROTULO_STATUS[c.status]}" para "${ROTULO_STATUS[para]}".`);
    }
    if (para === "RESOLVIDO") exigirPodeResolver(c);
    await eventoDeStatus(tx, c, para, autor.id);
    return { versao: await salvar(tx, c.id, efeitosDoStatus(c.status, para, new Date())) };
  });
}

// ─── Dados do chamado ───────────────────────────────────────────────────────

export interface AlteracaoDados {
  /** `null` volta o serviço para "a definir" (D-127); não vale para ticket Resolvido. */
  servicoId?: string | null;
  urgencia?: string;
  assunto?: string;
  justificativa?: string | null;
  tags?: string[];
  /** Valores dos campos adicionais (vazio remove). Os obrigatórios do serviço final precisam ficar preenchidos. */
  campos?: ValoresCampos;
}

export type ResultadoAlteracao = { versao: number } | { erros: ErrosCampos };

export async function alterarDados(autor: AutorDaAcao, chamadoId: string, alteracao: AlteracaoDados, versao?: number): Promise<ResultadoAlteracao> {
  garantirPermissao(autor, "chamados.editar");
  const erros: ErrosCampos = {};

  return banco.$transaction(async (tx) => {
    const c = await carregarParaAlterar(tx, chamadoId, versao);
    if (statusEncerrado(c.status)) throw new ErroValidacao(MENSAGEM_ENCERRADO);
    const dados: DadosChamado = {};
    const eventos: [CodigoEvento, Record<string, unknown>, Record<string, unknown>][] = [];

    let servico = c.servicoId ? await tx.servico.findUnique({ where: { id: c.servicoId }, include: { pai: true } }) : null;
    let semServico = false;
    if (alteracao.servicoId === null && c.servicoId) {
      // D-127: o serviço pode voltar para "a definir" (o N1 ainda vai escolher); os campos adicionais dele saem junto.
      if (c.status === "RESOLVIDO") erros.servicoId = "Ticket resolvido precisa de serviço.";
      else {
        eventos.push(["SERVICO_ALTERADO", { servico: servico?.nome ?? null }, { servico: null }]);
        dados.servicoId = null;
        servico = null;
        semServico = true;
      }
    } else if (alteracao.servicoId && alteracao.servicoId !== c.servicoId) {
      const novo = await servicoEscolhivel(tx, alteracao.servicoId);
      if (!novo) erros.servicoId = "Escolha um serviço do catálogo.";
      else {
        eventos.push(["SERVICO_ALTERADO", { servico: servico?.nome ?? null }, { servico: novo.nome }]);
        dados.servicoId = novo.id;
        servico = novo;
      }
    }
    if (alteracao.urgencia !== undefined && alteracao.urgencia !== c.urgencia) {
      if (!(URGENCIAS as readonly string[]).includes(alteracao.urgencia)) erros.urgencia = "Urgência inválida.";
      else {
        eventos.push(["URGENCIA_ALTERADA", { urgencia: c.urgencia }, { urgencia: alteracao.urgencia }]);
        dados.urgencia = alteracao.urgencia as UrgenciaChamado;
      }
    }
    if (alteracao.assunto !== undefined) {
      const assunto = normalizarAssunto(alteracao.assunto);
      if (!assunto) erros.assunto = `O assunto precisa ter de ${LIMITES.assuntoMin} a ${LIMITES.assuntoMax} caracteres.`;
      else if (assunto !== c.assunto) {
        eventos.push(["ASSUNTO_ALTERADO", { assunto: c.assunto }, { assunto }]);
        dados.assunto = assunto;
      }
    }
    if (alteracao.justificativa !== undefined) {
      const j = alteracao.justificativa ? normalizarTexto(alteracao.justificativa, 5000) : null;
      if (alteracao.justificativa && !j) erros.justificativa = "Máximo de 5000 caracteres.";
      else dados.justificativa = j;
    }
    let tags: string[] | null = null;
    if (alteracao.tags !== undefined) {
      const r = normalizarTags(alteracao.tags);
      if ("erro" in r) erros.tags = r.erro;
      else tags = r.tags;
    }

    // Campos adicionais: valores atuais + alterados, conferidos contra o serviço final.
    let valores: { campoId: string; valor: string }[] | null = semServico ? [] : null;
    if (servico && (alteracao.campos !== undefined || dados.servicoId)) {
      const atuais = Object.fromEntries((await tx.chamadoValorCampo.findMany({ where: { chamadoId: c.id } })).map((v) => [v.campoId, v.valor]));
      const definicoes = await camposDoServico(tx, servico as Parameters<typeof camposDoServico>[1]);
      const ids = new Set(definicoes.map((d) => d.campo.id));
      const mesclados = Object.fromEntries(Object.entries({ ...atuais, ...(alteracao.campos ?? {}) }).filter(([id]) => ids.has(id) || alteracao.campos?.[id] !== undefined));
      valores = validarCampos(definicoes, mesclados, erros);
    }
    if (Object.keys(erros).length) return { erros };

    for (const [codigo, antes, depois] of eventos) await registrarEvento(tx, c.id, autor.id, codigo, antes, depois);
    Object.assign(dados, await assumirNaInteracao(tx, c, autor.id));
    if (tags) {
      const tagIds = await idsDeTags(tx, tags);
      await tx.chamadoTag.deleteMany({ where: { chamadoId: c.id } });
      await tx.chamadoTag.createMany({ data: tagIds.map((tagId) => ({ chamadoId: c.id, tagId })) });
    }
    if (valores) {
      await tx.chamadoValorCampo.deleteMany({ where: { chamadoId: c.id } });
      await tx.chamadoValorCampo.createMany({ data: valores.map((v) => ({ chamadoId: c.id, ...v })) });
    }
    return { versao: await salvar(tx, c.id, dados) };
  });
}

// ─── Solicitantes do chamado (D-058, D-060) ─────────────────────────────────

/**
 * Acrescenta um solicitante além do principal. Todo solicitante vê o chamado no portal, responde e aprova ou recusa a
 * solução, então só entra quem é elegível (solicitantes.ts). Gera evento no histórico.
 */
export async function adicionarSolicitante(autor: AutorDaAcao, chamadoId: string, pessoaId: string, versao?: number): Promise<{ versao: number }> {
  garantirPermissao(autor, "chamados.editar");
  garantirPermissao(autor, "chamados.ver_todos"); // dá acesso de cliente ao chamado: só quem abre qualquer ticket (como nas ações em lote)
  exigirUuid(pessoaId, "Pessoa inválida.");
  return banco.$transaction(async (tx) => {
    const c = await carregarParaAlterar(tx, chamadoId, versao);
    if (statusEncerrado(c.status)) throw new ErroValidacao(MENSAGEM_ENCERRADO);
    if (pessoaId === c.solicitanteId) throw new ErroValidacao("Esta pessoa já é o solicitante principal do ticket.");
    const atuais = await tx.chamadoSolicitante.findMany({ where: { chamadoId: c.id }, select: { pessoaId: true } });
    if (atuais.some((a) => a.pessoaId === pessoaId)) throw new ErroValidacao("Esta pessoa já é solicitante do ticket.");
    if (atuais.length >= LIMITES.solicitantesAdicionaisPorChamado) {
      throw new ErroValidacao(`No máximo ${LIMITES.solicitantesAdicionaisPorChamado} solicitantes além do principal.`);
    }
    const pessoa = await tx.pessoa.findFirst({ where: { id: pessoaId, ...filtroSolicitanteElegivel(c) }, select: { nome: true } });
    if (!pessoa) throw new ErroValidacao("Esta pessoa não pode ser solicitante do ticket: precisa ser cliente da empresa do ticket (agente só em ticket interno).");
    await tx.chamadoSolicitante.create({ data: { chamadoId: c.id, pessoaId } });
    await registrarEvento(tx, c.id, autor.id, "SOLICITANTE_ADICIONADO", null, { solicitante: pessoa.nome });
    return { versao: await salvar(tx, c.id, await assumirNaInteracao(tx, c, autor.id)) };
  });
}

/** Tira um solicitante adicional (o principal não sai). A pessoa deixa de ver o chamado no portal. Gera evento. */
export async function removerSolicitante(autor: AutorDaAcao, chamadoId: string, pessoaId: string, versao?: number): Promise<{ versao: number }> {
  garantirPermissao(autor, "chamados.editar");
  garantirPermissao(autor, "chamados.ver_todos");
  exigirUuid(pessoaId, "Pessoa inválida.");
  return banco.$transaction(async (tx) => {
    const c = await carregarParaAlterar(tx, chamadoId, versao);
    if (statusEncerrado(c.status)) throw new ErroValidacao(MENSAGEM_ENCERRADO);
    const vinculo = await tx.chamadoSolicitante.findUnique({
      where: { chamadoId_pessoaId: { chamadoId: c.id, pessoaId } },
      select: { pessoa: { select: { nome: true } } },
    });
    if (!vinculo) throw new ErroValidacao("Esta pessoa não é solicitante adicional do ticket.");
    await tx.chamadoSolicitante.delete({ where: { chamadoId_pessoaId: { chamadoId: c.id, pessoaId } } });
    await registrarEvento(tx, c.id, autor.id, "SOLICITANTE_REMOVIDO", { solicitante: vinculo.pessoa.nome }, null);
    return { versao: await salvar(tx, c.id, await assumirNaInteracao(tx, c, autor.id)) };
  });
}

/**
 * Público ou interno (D-129), escolhido no bloco do Solicitante. Público: os solicitantes veem o ticket no portal. Interno: o
 * cliente não vê. Agente só é solicitante de ticket interno, então o ticket com agente entre os solicitantes não fica público.
 * Gera evento no histórico.
 */
export async function alterarVisibilidade(autor: AutorDaAcao, chamadoId: string, interno: boolean, versao?: number): Promise<{ versao: number }> {
  garantirPermissao(autor, "chamados.editar");
  garantirPermissao(autor, "chamados.ver_todos"); // tornar público dá acesso de cliente ao ticket
  if (typeof interno !== "boolean") throw new ErroValidacao("Escolha público ou interno.");
  return banco.$transaction(async (tx) => {
    const c = await carregarParaAlterar(tx, chamadoId, versao);
    if (statusEncerrado(c.status)) throw new ErroValidacao(MENSAGEM_ENCERRADO);
    if (c.interno === interno) return { versao: c.versao };
    if (!interno) {
      const agente = await tx.pessoa.findFirst({
        where: { tipo: "AGENTE", OR: [{ id: c.solicitanteId }, { chamadosComoSolicitanteAdicional: { some: { chamadoId: c.id } } }] },
        select: { nome: true },
      });
      if (agente) throw new ErroValidacao(`${agente.nome} é agente e só pode ser solicitante de ticket interno. Troque o solicitante antes de deixar o ticket público.`);
    }
    await registrarEvento(tx, c.id, autor.id, "VISIBILIDADE_ALTERADA", { interno: c.interno }, { interno });
    return { versao: await salvar(tx, c.id, { interno, ...(await assumirNaInteracao(tx, c, autor.id)) }) };
  });
}

// ─── Retorno agendado ao cliente (D-054, D-070) ─────────────────────────────

/**
 * Marca (ou, com `quando` nulo, tira) o retorno agendado ao cliente. Só ticket aberto e com agente (é ele quem recebe o
 * aviso no sino). Não muda por conta da resposta ao cliente: só o agente limpa, ou o ticket é resolvido, fechado
 * ou fica sem agente. Gera evento no histórico.
 */
export async function agendarRetorno(autor: AutorDaAcao, chamadoId: string, quando: Date | null, versao?: number): Promise<{ versao: number }> {
  garantirPermissao(autor, "chamados.editar");
  garantirPermissao(autor, "chamados.ver_todos");
  return banco.$transaction(async (tx) => {
    const c = await carregarParaAlterar(tx, chamadoId, versao);
    if (!statusAberto(c.status)) throw new ErroValidacao("Só ticket aberto pode ter retorno agendado.");
    let assumiu: DadosChamado = {};
    if (quando) {
      const problema = problemaDoAgendamento(quando, new Date());
      if (problema) throw new ErroValidacao(problema);
      if (c.agendadoPara?.getTime() !== quando.getTime()) assumiu = await assumirNaInteracao(tx, c, autor.id);
      if (!c.responsavelId && !assumiu.responsavelId) throw new ErroValidacao("Defina o agente do ticket antes de agendar o retorno.");
      if (c.agendadoPara?.getTime() === quando.getTime()) return { versao: c.versao };
      await registrarEvento(
        tx,
        c.id,
        autor.id,
        "AGENDAMENTO_DEFINIDO",
        c.agendadoPara ? { agendadoPara: c.agendadoPara.toISOString() } : null,
        { agendadoPara: quando.toISOString() },
      );
    } else {
      if (!c.agendadoPara) return { versao: c.versao };
      await registrarEvento(tx, c.id, autor.id, "AGENDAMENTO_REMOVIDO", { agendadoPara: c.agendadoPara.toISOString() }, { motivo: "retirado pelo agente" });
    }
    return { versao: await salvar(tx, c.id, { agendadoPara: quando, ...assumiu }) };
  });
}

// ─── Ticket pai e filho (D-112) ─────────────────────────────────────────────

/**
 * Árvore de vários níveis: cada ticket tem no máximo um pai e quantos filhos quiser; não há ciclo. Pai e filhos não têm
 * ligação de status. Ligar ou desligar exige chamados.editar e chamados.ver_todos (mexe em dois tickets e mostra um ao
 * cliente do outro, no portal). Toda mudança na árvore passa por uma trava única da transação: duas ligações ao mesmo
 * tempo não conseguem formar um ciclo entre si.
 */
const TRAVA_DA_ARVORE = 112001;
export const MAX_COPIAS = 200;

async function travarArvore(tx: Transacao): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${TRAVA_DA_ARVORE}::bigint)`;
}

/** Aceita "123" ou "#123". */
function lerNumero(bruto: unknown): number {
  const t = typeof bruto === "string" ? bruto.trim().replace(/^#/, "") : typeof bruto === "number" ? String(bruto) : "";
  if (!/^\d{1,9}$/.test(t)) throw new ErroValidacao("Informe o número do ticket.");
  return Number(t);
}

async function idPorNumero(tx: Transacao, bruto: unknown): Promise<string> {
  const numero = lerNumero(bruto);
  const c = await tx.chamado.findUnique({ where: { numero }, select: { id: true } });
  if (!c) throw new ErroValidacao(`O ticket #${numero} não existe.`);
  return c.id;
}

/** O próprio ticket e todos os que estão acima dele. UNION (sem ALL) para nunca girar em falso. */
async function idsAcima(tx: Transacao, id: string): Promise<string[]> {
  const linhas = await tx.$queryRaw<{ id: string }[]>`
    WITH RECURSIVE acima AS (
      SELECT id, "paiId" FROM chamado WHERE id = ${id}::uuid
      UNION
      SELECT c.id, c."paiId" FROM chamado c JOIN acima a ON c.id = a."paiId"
    ) SELECT id::text AS id FROM acima`;
  return linhas.map((l) => l.id);
}

/** Liga filho → pai já com a árvore travada. Devolve as versões novas dos dois. */
async function ligar(tx: Transacao, autorId: string, pai: ChamadoTravado, filho: ChamadoTravado): Promise<{ pai: number; filho: number }> {
  if (pai.id === filho.id) throw new ErroValidacao("Um ticket não pode ser pai dele mesmo.");
  if (filho.paiId === pai.id) throw new ErroValidacao(`O #${filho.numero} já é filho do #${pai.numero}.`);
  if (filho.paiId) {
    const atual = await tx.chamado.findUniqueOrThrow({ where: { id: filho.paiId }, select: { numero: true } });
    throw new ErroValidacao(`O #${filho.numero} já tem ticket pai (#${atual.numero}). Desvincule antes de escolher outro.`);
  }
  if ((await idsAcima(tx, pai.id)).includes(filho.id)) {
    throw new ErroValidacao(`O #${pai.numero} já está abaixo do #${filho.numero}: a ligação formaria um ciclo.`);
  }
  await registrarEvento(tx, filho.id, autorId, "PAI_DEFINIDO", null, { numero: pai.numero, assunto: pai.assunto });
  await registrarEvento(tx, pai.id, autorId, "FILHO_ADICIONADO", null, { numero: filho.numero, assunto: filho.assunto });
  return { filho: await salvar(tx, filho.id, { paiId: pai.id }), pai: await salvar(tx, pai.id, {}) };
}

async function desligar(tx: Transacao, autorId: string, pai: ChamadoTravado, filho: ChamadoTravado): Promise<{ pai: number; filho: number }> {
  if (filho.paiId !== pai.id) throw new ErroValidacao(`O #${filho.numero} não é filho do #${pai.numero}.`);
  await registrarEvento(tx, filho.id, autorId, "PAI_REMOVIDO", { numero: pai.numero, assunto: pai.assunto }, null);
  await registrarEvento(tx, pai.id, autorId, "FILHO_REMOVIDO", { numero: filho.numero, assunto: filho.assunto }, null);
  return { filho: await salvar(tx, filho.id, { paiId: null }), pai: await salvar(tx, pai.id, {}) };
}

function exigirPermissaoDaArvore(autor: AutorDaAcao): void {
  garantirPermissao(autor, "chamados.editar");
  garantirPermissao(autor, "chamados.ver_todos");
}

/** Na tela do ticket: "Ticket pai → Relacionar a um já existente". A versão conferida é a do ticket da tela. */
export async function definirPai(autor: AutorDaAcao, chamadoId: string, numeroPai: unknown, versao?: number): Promise<{ versao: number }> {
  exigirPermissaoDaArvore(autor);
  return banco.$transaction(async (tx) => {
    await travarArvore(tx);
    const filho = await carregarParaAlterar(tx, chamadoId, versao);
    const pai = await carregarParaAlterar(tx, await idPorNumero(tx, numeroPai));
    return { versao: (await ligar(tx, autor.id, pai, filho)).filho };
  });
}

/** Na tela do ticket: "Ticket filho → Relacionar a um já existente". */
export async function adicionarFilho(autor: AutorDaAcao, chamadoId: string, numeroFilho: unknown, versao?: number): Promise<{ versao: number }> {
  exigirPermissaoDaArvore(autor);
  return banco.$transaction(async (tx) => {
    await travarArvore(tx);
    const pai = await carregarParaAlterar(tx, chamadoId, versao);
    const filho = await carregarParaAlterar(tx, await idPorNumero(tx, numeroFilho));
    return { versao: (await ligar(tx, autor.id, pai, filho)).pai };
  });
}

/** Desfaz uma ligação vista de qualquer um dos dois tickets: `chamadoId` é o da tela (cuja versão é conferida). */
export async function desvincular(autor: AutorDaAcao, chamadoId: string, outroId: string, versao?: number): Promise<{ versao: number }> {
  exigirPermissaoDaArvore(autor);
  exigirUuid(outroId);
  return banco.$transaction(async (tx) => {
    await travarArvore(tx);
    const daTela = await carregarParaAlterar(tx, chamadoId, versao);
    const outro = await carregarParaAlterar(tx, outroId);
    if (daTela.paiId === outro.id) return { versao: (await desligar(tx, autor.id, outro, daTela)).filho };
    if (outro.paiId === daTela.id) return { versao: (await desligar(tx, autor.id, daTela, outro)).pai };
    throw new ErroValidacao(`Os tickets #${daTela.numero} e #${outro.numero} não estão ligados.`);
  });
}

/**
 * Interações levadas ao criar o pai ou o filho: as mensagens públicas e ações internas do ticket de origem, em ordem
 * ("primeira" e "ultima" contam só elas). A descrição do pedido não entra na escolha: o novo ticket já nasce com ela.
 */
export type EscolhaDeInteracoes = "todas" | "primeira" | "ultima" | "nenhuma" | { ids: string[] };

export interface VinculoNaAbertura {
  /** Ticket de onde partiu a criação. */
  origemId: string;
  /** O que o novo ticket é do de origem. */
  papel: "filho" | "pai";
  interacoes: EscolhaDeInteracoes;
}

interface VinculoPreparado {
  origemId: string;
  papel: "filho" | "pai";
  copias: { id: string; tipo: "MENSAGEM_PUBLICA" | "NOTA_INTERNA"; autorId: string | null; texto: string | null; html: string | null; origem: OrigemChamado | null; criadoEm: Date }[];
  origemOrganizacaoId: string | null;
  origemInterno: boolean;
}

/** Itens que podem ser levados do ticket de origem, na ordem em que aparecem nele. */
async function itensCopiaveis(db: Transacao | typeof banco, origemId: string) {
  const origem = await db.chamado.findUnique({
    where: { id: origemId },
    select: {
      id: true,
      paiId: true,
      organizacaoId: true,
      interno: true,
      interacoes: {
        where: { tipo: { in: ["MENSAGEM_PUBLICA", "NOTA_INTERNA"] } },
        orderBy: { criadoEm: "asc" },
        select: { id: true, tipo: true, autorId: true, texto: true, html: true, origem: true, criadoEm: true },
      },
    },
  });
  if (!origem) return null;
  const itens: VinculoPreparado["copias"] = origem.interacoes.map((i) => ({ ...i, tipo: i.tipo as "MENSAGEM_PUBLICA" | "NOTA_INTERNA" }));
  return { origem, itens };
}

/** Escolhe as cópias conforme a opção da tela. Exportada para os testes. */
export function escolherCopias<T extends { id: string }>(itens: T[], escolha: EscolhaDeInteracoes): T[] | null {
  if (escolha === "todas") return itens;
  if (escolha === "nenhuma") return [];
  if (escolha === "primeira") return itens.slice(0, 1);
  if (escolha === "ultima") return itens.slice(-1);
  if (typeof escolha !== "object" || !Array.isArray(escolha.ids)) return null;
  const pedidos = new Set(escolha.ids);
  if ([...pedidos].some((id) => !itens.some((i) => i.id === id))) return null;
  return itens.filter((i) => pedidos.has(i.id));
}

async function prepararVinculo(autor: AutorDaAcao, v: VinculoNaAbertura, erros: ErrosCampos): Promise<VinculoPreparado | null> {
  garantirPermissao(autor, "chamados.ver_todos");
  if (v.papel !== "filho" && v.papel !== "pai") {
    erros.vinculo = "Vínculo inválido.";
    return null;
  }
  const lido = UUID.test(v.origemId ?? "") ? await itensCopiaveis(banco, v.origemId) : null;
  if (!lido) {
    erros.vinculo = "O ticket de origem não existe.";
    return null;
  }
  if (v.papel === "pai" && lido.origem.paiId) {
    erros.vinculo = "O ticket de origem já tem pai: desvincule antes de criar outro.";
    return null;
  }
  const copias = escolherCopias(lido.itens, v.interacoes);
  if (!copias) {
    erros.vinculo = "Escolha as interações a levar entre as do ticket de origem.";
    return null;
  }
  if (copias.length > MAX_COPIAS) {
    erros.vinculo = `No máximo ${MAX_COPIAS} interações por vez.`;
    return null;
  }
  return { origemId: v.origemId, papel: v.papel, copias, origemOrganizacaoId: lido.origem.organizacaoId, origemInterno: lido.origem.interno };
}

/**
 * Liga o ticket recém-criado ao de origem e grava as cópias (autor, texto e data originais, com a marca do ticket de
 * origem). Mensagem pública só continua pública se os dois tickets são da mesma empresa e nenhum é interno: senão entra
 * como ação interna, para o cliente de um ticket não ver a conversa de outro.
 */
async function aplicarVinculo(
  tx: Transacao,
  autorId: string,
  novo: { id: string; numero: number },
  dadosNovo: { organizacaoId: string | null; interno: boolean },
  v: VinculoPreparado,
): Promise<void> {
  await travarArvore(tx);
  const origem = await carregarParaAlterar(tx, v.origemId, undefined, "O ticket de origem não existe.");
  const criado = await carregarParaAlterar(tx, novo.id);
  if (v.papel === "filho") await ligar(tx, autorId, origem, criado);
  else await ligar(tx, autorId, criado, origem);
  const mesmaConversa = !v.origemInterno && !dadosNovo.interno && v.origemOrganizacaoId !== null && v.origemOrganizacaoId === dadosNovo.organizacaoId;
  if (v.copias.length) {
    await tx.interacao.createMany({
      data: v.copias.map((c) => ({
        chamadoId: novo.id,
        tipo: c.tipo === "MENSAGEM_PUBLICA" && !mesmaConversa ? ("NOTA_INTERNA" as const) : c.tipo,
        autorId: c.autorId,
        texto: c.texto,
        html: c.html,
        origem: c.origem,
        criadoEm: c.criadoEm,
        copiadaDeChamadoId: origem.id,
      })),
    });
  }
}

export type ResultadoRelacionado = { numero: number } | { erro: string };

/**
 * "Opções → Ticket pai/filho → Criar novo" (D-112, D-115): abre na hora, sem sair do ticket de origem, um ticket com os
 * mesmos solicitante, empresa, serviço, campos, urgência, interno e descrição; o assunto vem da janela (o de origem se
 * vazio). Fica na fila e com o agente do ticket de origem, ou nos escolhidos na janela (D-118); não passa pela fila de entrada. Liga ao de origem e leva as interações escolhidas. Mesmas regras e permissões da abertura pelo agente.
 */
export async function criarRelacionado(
  autor: AutorDaAcao,
  origemId: string,
  papel: "filho" | "pai",
  interacoes: EscolhaDeInteracoes,
  assuntoBruto?: string,
  /** Fila e agente escolhidos na janela; sem escolha, os do ticket de origem (não vai para a fila de entrada). */
  destinoEscolhido?: Destino | null,
): Promise<ResultadoRelacionado> {
  exigirPermissaoDaArvore(autor);
  exigirUuid(origemId);
  const o = await banco.chamado.findUnique({
    where: { id: origemId },
    select: {
      solicitanteId: true,
      organizacaoId: true,
      servicoId: true,
      urgencia: true,
      interno: true,
      assunto: true,
      descricao: true,
      equipeId: true,
      responsavelId: true,
      valores: { select: { campoId: true, valor: true } },
    },
  });
  if (!o) throw new ErroValidacao("Ticket não encontrado.");
  if (!o.servicoId) return { erro: "Defina o serviço deste ticket antes de criar o relacionado." };
  const servico = await servicoEscolhivel(banco, o.servicoId);
  if (!servico) return { erro: "O serviço deste ticket foi desativado ou dividido: escolha outro serviço antes de criar o relacionado." };
  // Só os campos do serviço atual: valores de um serviço anterior ficam no ticket de origem, mas o novo os recusaria.
  const doServico = new Set((await camposDoServico(banco, servico)).map((c) => c.campo.id));
  const r = await abrirChamado(autor, {
    solicitanteId: o.solicitanteId,
    organizacaoId: o.organizacaoId,
    servicoId: o.servicoId,
    urgencia: o.urgencia,
    interno: o.interno,
    assunto: (assuntoBruto ?? "").trim() || o.assunto,
    descricao: o.descricao,
    campos: Object.fromEntries(o.valores.filter((v) => doServico.has(v.campoId)).map((v) => [v.campoId, v.valor])),
    vinculo: { origemId, papel, interacoes },
    destino: destinoEscolhido
      ? {
          ...destinoEscolhido,
          // Manter o agente que o ticket de origem já tem vale mesmo se ele estiver fora da fila.
          aceitarForaDaFila: destinoEscolhido.equipeId === o.equipeId && (destinoEscolhido.responsavelId ?? null) === o.responsavelId,
        }
      : { equipeId: o.equipeId, responsavelId: o.responsavelId, aceitarForaDaFila: true },
  });
  if ("erros" in r) return { erro: Object.values(r.erros)[0] ?? "Não foi possível criar o ticket." };
  return { numero: r.numero };
}
