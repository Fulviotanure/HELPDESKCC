import "server-only";
import { cnpjValido, normalizarDocumento } from "@/modulos/documentos/cnpj-cpf";
import { converterRespostaBrasilApi, type DadosReceita } from "./receita";

export type { DadosReceita };

/**
 * Consulta de CNPJ na BrasilAPI (dados públicos da Receita Federal; gratuita, sem chave) — D-042.
 * Só preenche o formulário: quem salva é o agente, e o servidor valida tudo de novo ao salvar.
 * Proteções (auditoria B6): URL só da variável de ambiente (https em produção), sem seguir redirecionamento, resposta
 * de até 100 KB, tempo limite e limite de consultas por pessoa.
 */

const URL_BASE = process.env.CNPJ_API_URL ?? "https://brasilapi.com.br/api/cnpj/v1";
const TEMPO_LIMITE_MS = 8000;
const TAMANHO_MAXIMO = 100_000;
const INDISPONIVEL = "Serviço de consulta de CNPJ indisponível. Preencha à mão ou tente mais tarde.";

export type ResultadoConsulta = { dados: DadosReceita } | { erro: string };

// Limite simples em memória (por processo): 10 consultas por minuto por pessoa.
const LIMITE_POR_MINUTO = 10;
const consultasRecentes = new Map<string, number[]>();

export function dentroDoLimite(pessoaId: string, agora = Date.now()): boolean {
  const recentes = (consultasRecentes.get(pessoaId) ?? []).filter((t) => agora - t < 60_000);
  if (recentes.length >= LIMITE_POR_MINUTO) {
    consultasRecentes.set(pessoaId, recentes);
    return false;
  }
  consultasRecentes.set(pessoaId, [...recentes, agora]);
  return true;
}

export async function consultarCnpj(bruto: string): Promise<ResultadoConsulta> {
  const cnpj = normalizarDocumento(bruto);
  if (cnpj.length !== 14 || !cnpjValido(cnpj)) return { erro: "CNPJ inválido." };
  if (!/^\d{14}$/.test(cnpj)) return { erro: "A consulta automática ainda não aceita CNPJ com letras; preencha à mão." };
  if (process.env.NODE_ENV === "production" && !URL_BASE.startsWith("https://")) return { erro: INDISPONIVEL };
  try {
    const resposta = await fetch(`${URL_BASE}/${cnpj}`, {
      headers: { accept: "application/json", "user-agent": "central-de-chamados" },
      signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
      cache: "no-store",
      redirect: "error",
    });
    if (resposta.status === 404) return { erro: "CNPJ não encontrado na Receita Federal." };
    if (resposta.status === 429) return { erro: "Muitas consultas seguidas. Tente de novo em alguns segundos." };
    if (!resposta.ok) return { erro: INDISPONIVEL };
    if (Number(resposta.headers.get("content-length") ?? 0) > TAMANHO_MAXIMO) return { erro: INDISPONIVEL };
    const texto = await resposta.text();
    if (texto.length > TAMANHO_MAXIMO) return { erro: INDISPONIVEL };
    const corpo = JSON.parse(texto) as unknown;
    if (!corpo || typeof corpo !== "object" || Array.isArray(corpo)) return { erro: INDISPONIVEL };
    return { dados: converterRespostaBrasilApi(corpo as Record<string, unknown>) };
  } catch {
    return { erro: INDISPONIVEL };
  }
}
