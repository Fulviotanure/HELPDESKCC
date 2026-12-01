/**
 * Validação das visões (critério 8): o filtro, as colunas e a ordenação vêm de JSON salvo ou enviado pela tela e só
 * passam se baterem com a lista fechada de campos, operadores e valores. Nada daqui vira SQL direto.
 */
import { LIMITES, normalizarTag, STATUS as STATUS_CHAMADO, URGENCIAS as URGENCIAS_CHAMADO } from "../regras";
import { CHAVES_COLUNAS, type ChaveColuna, type Condicao, EU, FILA_ATUAL, type Filtro, MINHAS_EQUIPES, SEM_RESPONSAVEL } from "./definicoes";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATA = /^\d{4}-\d{2}-\d{2}$/;
// Fonte única em regras.ts (auditoria da Etapa 3, B5).
const STATUS: string[] = [...STATUS_CHAMADO];
const URGENCIAS: string[] = [...URGENCIAS_CHAMADO];
const ORIGENS = ["PORTAL", "EMAIL", "WHATSAPP", "TELEFONE", "API", "INTERNO"];

export const LIMITES_VISAO = { condicoes: 20, valores: 200, nome: 60, ultimosDias: 3650 } as const;

/** Colunas que não dá para ordenar (várias por ticket). */
export const COLUNAS_SEM_ORDENACAO: readonly ChaveColuna[] = ["tags"];

type Resultado<T> = { ok: T } | { erro: string };

function lista(v: unknown): unknown[] | null {
  return Array.isArray(v) && v.length > 0 && v.length <= LIMITES_VISAO.valores ? v : null;
}

function dataValida(v: unknown): v is string {
  if (typeof v !== "string" || !DATA.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v);
}

function validarCondicao(bruta: unknown): Resultado<Condicao> {
  if (!bruta || typeof bruta !== "object") return { erro: "Condição inválida." };
  const c = bruta as Record<string, unknown>;
  const valores = lista(c.valores);
  const deTodos = (aceitos: (v: unknown) => boolean) => valores && valores.every(aceitos) ? [...new Set(valores as string[])] : null;
  const umDe = (opcoes: string[]) => (v: unknown) => typeof v === "string" && opcoes.includes(v);
  const idOu = (...especiais: string[]) => (v: unknown) => typeof v === "string" && (UUID.test(v) || especiais.includes(v));

  switch (c.campo) {
    case "status":
    case "urgencia":
    case "origem": {
      const opcoes = c.campo === "status" ? STATUS : c.campo === "urgencia" ? URGENCIAS : ORIGENS;
      const v = deTodos(umDe(opcoes));
      return v ? { ok: { campo: c.campo, valores: v } as Condicao } : { erro: `Valores inválidos em ${c.campo}.` };
    }
    case "equipe": {
      const v = deTodos(idOu(FILA_ATUAL, MINHAS_EQUIPES));
      return v ? { ok: { campo: "equipe", valores: v } } : { erro: "Fila inválida no filtro." };
    }
    case "responsavel": {
      const v = deTodos(idOu(EU, SEM_RESPONSAVEL));
      return v ? { ok: { campo: "responsavel", valores: v } } : { erro: "Responsável inválido no filtro." };
    }
    case "servico":
    case "organizacao":
    case "solicitante": {
      const v = deTodos(idOu());
      return v ? { ok: { campo: c.campo, valores: v } } : { erro: `Valores inválidos em ${c.campo}.` };
    }
    case "tags": {
      // Mesma normalização da tag gravada no ticket; senão "Banco  Alfa" no filtro nunca acharia "banco alfa".
      const v = deTodos((t) => typeof t === "string" && normalizarTag(t).length > 0 && normalizarTag(t).length <= LIMITES.tagMax);
      return v ? { ok: { campo: "tags", valores: [...new Set(v.map(normalizarTag))] } } : { erro: "Tags inválidas no filtro." };
    }
    case "interno":
    case "aguardandoAgente":
    case "novoNaFila":
    case "agendado":
      return typeof c.valor === "boolean" ? { ok: { campo: c.campo, valor: c.valor } } : { erro: `Valor inválido em ${c.campo}.` };
    case "criadoEm":
    case "atualizadoEm": {
      const { ultimosDias, de, ate } = c;
      if (ultimosDias !== undefined) {
        if (de !== undefined || ate !== undefined) return { erro: "Use últimos dias ou intervalo, não os dois." };
        return Number.isInteger(ultimosDias) && (ultimosDias as number) >= 1 && (ultimosDias as number) <= LIMITES_VISAO.ultimosDias
          ? { ok: { campo: c.campo, ultimosDias: ultimosDias as number } }
          : { erro: "Últimos dias deve ser de 1 a 3650." };
      }
      if (de === undefined && ate === undefined) return { erro: "Informe o período." };
      if ((de !== undefined && !dataValida(de)) || (ate !== undefined && !dataValida(ate))) return { erro: "Data inválida no filtro." };
      if (de && ate && (de as string) > (ate as string)) return { erro: "A data inicial é depois da final." };
      return { ok: { campo: c.campo, ...(de ? { de: de as string } : {}), ...(ate ? { ate: ate as string } : {}) } };
    }
    default:
      return { erro: "Campo desconhecido no filtro." };
  }
}

export function validarFiltro(bruto: unknown): Resultado<Filtro> {
  if (!bruto || typeof bruto !== "object" || !Array.isArray((bruto as { condicoes?: unknown }).condicoes)) {
    return { erro: "Filtro inválido." };
  }
  const condicoes = (bruto as { condicoes: unknown[] }).condicoes;
  if (condicoes.length > LIMITES_VISAO.condicoes) return { erro: `No máximo ${LIMITES_VISAO.condicoes} condições.` };
  const saida: Condicao[] = [];
  for (const c of condicoes) {
    const r = validarCondicao(c);
    if ("erro" in r) return r;
    saida.push(r.ok);
  }
  return { ok: { condicoes: saida } };
}

export function validarColunas(bruto: unknown): Resultado<ChaveColuna[]> {
  if (!Array.isArray(bruto) || bruto.length === 0) return { erro: "Escolha pelo menos uma coluna." };
  if (!bruto.every((c) => typeof c === "string" && (CHAVES_COLUNAS as string[]).includes(c))) return { erro: "Coluna desconhecida." };
  if (new Set(bruto).size !== bruto.length) return { erro: "Coluna repetida." };
  return { ok: bruto as ChaveColuna[] };
}

export function validarOrdenacao(coluna: unknown): Resultado<ChaveColuna> {
  return typeof coluna === "string" && (CHAVES_COLUNAS as string[]).includes(coluna) && !COLUNAS_SEM_ORDENACAO.includes(coluna as ChaveColuna)
    ? { ok: coluna as ChaveColuna }
    : { erro: "Ordenação inválida." };
}
