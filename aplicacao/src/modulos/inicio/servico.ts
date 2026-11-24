import "server-only";
import { banco } from "@/lib/banco";
import { ErroValidacao } from "@/lib/erros";
import { type AutorDaAcao, garantirPermissao } from "@/modulos/permissoes/regras";

/**
 * Página inicial do atendimento (D-051, especificação 04, seção 4.3): avisos da equipe e links úteis.
 * Qualquer agente ativo lê; só quem tem `avisos.gerenciar` cadastra e exclui (regras no servidor, D-012).
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATA = /^\d{4}-\d{2}-\d{2}$/;
export const LIMITES_INICIO = { titulo: 120, texto: 2000, nomeLink: 80, url: 500, descricaoLink: 200, itens: 50 } as const;

function exigirAgente(autor: AutorDaAcao) {
  if (autor.tipo !== "AGENTE" || autor.situacaoAcesso !== "ATIVA") throw new ErroValidacao("Acesso negado.");
}

function exigirId(id: string, rotulo: string) {
  if (!UUID.test(id ?? "")) throw new ErroValidacao(`${rotulo} não encontrado.`);
}

/** Hoje no fuso de Brasília, como data (o aviso vale até o fim do dia `validoAte`). */
function hojeEmBrasilia(agora = new Date()): Date {
  const dia = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora);
  return new Date(`${dia}T00:00:00Z`);
}

// ─── Avisos ─────────────────────────────────────────────────────────────────

export interface DadosAviso {
  titulo: string;
  texto: string;
  /** "AAAA-MM-DD" ou vazio. */
  validoAte?: string | null;
}

function validarAviso(d: DadosAviso) {
  const titulo = (d.titulo ?? "").replace(/\s+/g, " ").trim();
  if (titulo.length < 3 || titulo.length > LIMITES_INICIO.titulo) throw new ErroValidacao(`O título precisa ter de 3 a ${LIMITES_INICIO.titulo} caracteres.`);
  const texto = (d.texto ?? "").replace(/\r\n/g, "\n").trim();
  if (!texto || texto.length > LIMITES_INICIO.texto) throw new ErroValidacao(`Escreva o aviso (até ${LIMITES_INICIO.texto} caracteres).`);
  let validoAte: Date | null = null;
  if (d.validoAte) {
    const valido = DATA.test(d.validoAte) && !Number.isNaN(new Date(`${d.validoAte}T00:00:00Z`).getTime());
    if (!valido || !new Date(`${d.validoAte}T00:00:00Z`).toISOString().startsWith(d.validoAte)) throw new ErroValidacao("Data de validade inválida.");
    validoAte = new Date(`${d.validoAte}T00:00:00Z`);
    if (validoAte < hojeEmBrasilia()) throw new ErroValidacao("A validade não pode ser antes de hoje.");
  }
  return { titulo, texto, validoAte };
}

/** Avisos em vigor (sem validade ou até hoje), mais novos primeiro. */
export async function avisosEmVigor(autor: AutorDaAcao) {
  exigirAgente(autor);
  return banco.aviso.findMany({
    where: { OR: [{ validoAte: null }, { validoAte: { gte: hojeEmBrasilia() } }] },
    orderBy: { criadoEm: "desc" },
    take: LIMITES_INICIO.itens,
    select: { id: true, titulo: true, texto: true, validoAte: true, criadoEm: true, criadoPor: { select: { nome: true } } },
  });
}

/** Todos, inclusive vencidos (tela de cadastro). */
export async function listarAvisos(autor: AutorDaAcao) {
  garantirPermissao(autor, "avisos.gerenciar");
  return banco.aviso.findMany({
    orderBy: { criadoEm: "desc" },
    take: 200,
    select: { id: true, titulo: true, texto: true, validoAte: true, criadoEm: true, criadoPor: { select: { nome: true } } },
  });
}

export async function criarAviso(autor: AutorDaAcao, dados: DadosAviso) {
  garantirPermissao(autor, "avisos.gerenciar");
  return banco.aviso.create({ data: { ...validarAviso(dados), criadoPorId: autor.id }, select: { id: true } });
}

export async function excluirAviso(autor: AutorDaAcao, id: string) {
  garantirPermissao(autor, "avisos.gerenciar");
  exigirId(id, "Aviso");
  const r = await banco.aviso.deleteMany({ where: { id } });
  if (!r.count) throw new ErroValidacao("Aviso não encontrado.");
}

// ─── Links úteis ────────────────────────────────────────────────────────────

export interface DadosLink {
  nome: string;
  url: string;
  descricao?: string | null;
  ordem?: number | string | null;
}

function validarLink(d: DadosLink) {
  const nome = (d.nome ?? "").replace(/\s+/g, " ").trim();
  if (nome.length < 2 || nome.length > LIMITES_INICIO.nomeLink) throw new ErroValidacao(`O nome precisa ter de 2 a ${LIMITES_INICIO.nomeLink} caracteres.`);
  const bruto = (d.url ?? "").trim();
  let url: URL | null = null;
  try {
    url = new URL(bruto);
  } catch {
    url = null;
  }
  // Só http/https: javascript:, data: e afins nunca viram link clicável.
  if (!url || !["http:", "https:"].includes(url.protocol) || bruto.length > LIMITES_INICIO.url) {
    throw new ErroValidacao("Informe um endereço completo começando com https:// (ou http://).");
  }
  const descricao = (d.descricao ?? "").replace(/\s+/g, " ").trim() || null;
  if (descricao && descricao.length > LIMITES_INICIO.descricaoLink) throw new ErroValidacao(`A descrição tem no máximo ${LIMITES_INICIO.descricaoLink} caracteres.`);
  const ordem = d.ordem === undefined || d.ordem === null || d.ordem === "" ? 0 : Number(d.ordem);
  if (!Number.isInteger(ordem) || ordem < 0 || ordem > 999) throw new ErroValidacao("A ordem é um número de 0 a 999.");
  return { nome, url: url.toString(), descricao, ordem };
}

export async function listarLinks(autor: AutorDaAcao) {
  exigirAgente(autor);
  return banco.linkUtil.findMany({
    orderBy: [{ ordem: "asc" }, { nome: "asc" }],
    take: LIMITES_INICIO.itens,
    select: { id: true, nome: true, url: true, descricao: true, ordem: true },
  });
}

export async function criarLink(autor: AutorDaAcao, dados: DadosLink) {
  garantirPermissao(autor, "avisos.gerenciar");
  return banco.linkUtil.create({ data: { ...validarLink(dados), criadoPorId: autor.id }, select: { id: true } });
}

export async function excluirLink(autor: AutorDaAcao, id: string) {
  garantirPermissao(autor, "avisos.gerenciar");
  exigirId(id, "Link");
  const r = await banco.linkUtil.deleteMany({ where: { id } });
  if (!r.count) throw new ErroValidacao("Link não encontrado.");
}
