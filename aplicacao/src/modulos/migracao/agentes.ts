import { emailDeAgentePermitido, MENSAGEM_EMAIL_AGENTE } from "@/modulos/acesso/google";
import { emailValido } from "@/lib/validacao";
import { fusoLocal, lista, nomeLocal, primeiroEmail, texto } from "./campos";

/**
 * Agentes da planilha "Exportação de Pessoas" do Movidesk (D-045). Puro: converte registros do CSV no que será
 * gravado e diz por que cada registro ficou de fora. Nenhum dado real fica no código: a planilha é lida em execução.
 */

export interface AgenteMovidesk {
  /** Posição do registro na planilha (1 = primeiro depois do cabeçalho). */
  registro: number;
  nome: string;
  email: string;
  /** Nome do perfil de acesso local. */
  perfil: string;
  /** Nomes das equipes locais. */
  equipes: string[];
  ativo: boolean;
  cargo: string | null;
  codigoReferencia: string | null;
  codigoReferenciaAdicional: string | null;
  fusoHorario: string | null;
}

export interface RegistroIgnorado {
  registro: number;
  motivo: string;
}

export function ehAgenteMovidesk(r: Record<string, string>): boolean {
  return r["Tipo"] === "Pessoa" && lista(r["Perfil"]).includes("Agente");
}

/**
 * @param perfisLocais nomes dos perfis de agente que existem no banco (para recusar o que não tem correspondente).
 */
export function mapearAgentes(
  registros: Record<string, string>[],
  perfisLocais: ReadonlySet<string>,
): { agentes: AgenteMovidesk[]; ignorados: RegistroIgnorado[] } {
  const agentes: AgenteMovidesk[] = [];
  const ignorados: RegistroIgnorado[] = [];
  const emailsVistos = new Set<string>();

  registros.forEach((r, i) => {
    if (!ehAgenteMovidesk(r)) return;
    const registro = i + 1;
    const nome = texto(r["Nome fantasia"], 200) ?? texto(r["Razão social"], 200);
    const email = primeiroEmail(r["E-mail"]);
    const perfil = nomeLocal(r["Perfil de acesso"] ?? "");

    let motivo: string | null = null;
    if (!nome) motivo = "sem nome";
    else if (!email) motivo = "sem e-mail";
    else if (!emailValido(email)) motivo = "e-mail inválido";
    else if (!emailDeAgentePermitido(email)) motivo = MENSAGEM_EMAIL_AGENTE;
    else if (emailsVistos.has(email)) motivo = "e-mail repetido na planilha";
    else if (!perfisLocais.has(perfil)) motivo = `perfil sem correspondente: "${perfil}"`;
    if (motivo || !nome) {
      ignorados.push({ registro, motivo: motivo ?? "sem nome" });
      return;
    }

    emailsVistos.add(email);
    agentes.push({
      registro,
      nome,
      email,
      perfil,
      equipes: [...new Set(lista(r["Equipe"]).map(nomeLocal))],
      ativo: (r["Ativo"] ?? "").trim().toLowerCase() === "sim",
      cargo: texto(r["Cargo"], 100),
      codigoReferencia: texto(r["Cód. Ref."], 100),
      codigoReferenciaAdicional: texto(r["Cód. Ref. Adicional"], 100),
      fusoHorario: fusoLocal(r["Fuso horário"]),
    });
  });

  return { agentes, ignorados };
}
