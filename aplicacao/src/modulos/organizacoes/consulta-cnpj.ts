import "server-only";
import { cnpjValido, normalizarDocumento } from "@/modulos/documentos/cnpj-cpf";
import { converterRespostaBrasilApi, type DadosReceita } from "./receita";

export type { DadosReceita };

/**
 * Consulta de CNPJ na BrasilAPI (dados públicos da Receita Federal; gratuita, sem chave) — D-042.
 * Só preenche o formulário: quem salva é o agente, e o servidor valida tudo de novo ao salvar.
 */

const URL_BASE = process.env.CNPJ_API_URL ?? "https://brasilapi.com.br/api/cnpj/v1";
const TEMPO_LIMITE_MS = 8000;

export type ResultadoConsulta = { dados: DadosReceita } | { erro: string };

export async function consultarCnpj(bruto: string): Promise<ResultadoConsulta> {
  const cnpj = normalizarDocumento(bruto);
  if (cnpj.length !== 14 || !cnpjValido(cnpj)) return { erro: "CNPJ inválido." };
  if (!/^\d{14}$/.test(cnpj)) return { erro: "A consulta automática ainda não aceita CNPJ com letras; preencha à mão." };
  try {
    const resposta = await fetch(`${URL_BASE}/${cnpj}`, {
      headers: { accept: "application/json", "user-agent": "central-de-chamados" },
      signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
      cache: "no-store",
    });
    if (resposta.status === 404) return { erro: "CNPJ não encontrado na Receita Federal." };
    if (resposta.status === 429) return { erro: "Muitas consultas seguidas. Tente de novo em alguns segundos." };
    if (!resposta.ok) return { erro: "Serviço de consulta de CNPJ indisponível. Preencha à mão ou tente mais tarde." };
    return { dados: converterRespostaBrasilApi((await resposta.json()) as Record<string, unknown>) };
  } catch {
    return { erro: "Serviço de consulta de CNPJ indisponível. Preencha à mão ou tente mais tarde." };
  }
}
