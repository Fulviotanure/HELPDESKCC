/**
 * Regras puras de entrada e de roteamento por situação de acesso (especificação 4.0 e 4.2; critérios 5 e 14).
 */
import type { SituacaoAcesso, TipoPessoa } from "@/generated/prisma/enums";

export interface EstadoPessoa {
  situacaoAcesso: SituacaoAcesso;
  tipo: TipoPessoa | null;
  excluida: boolean;
}

export type OrigemSessao = "google" | "senha" | "outra";

export type DecisaoSessao =
  | { permitir: false }
  | { permitir: true; ativarPeloGoogle: boolean };

/**
 * Pode criar sessão? Excluída e bloqueada nunca. SEM_ACESSO e CONVIDADA só pelo Google, que acabou de verificar o
 * e-mail (equivale a aceitar o convite: a pessoa vira ATIVA e mantém perfil e vínculos — critério 17).
 */
export function decidirCriacaoSessao(p: EstadoPessoa, origem: OrigemSessao): DecisaoSessao {
  if (p.excluida || p.situacaoAcesso === "BLOQUEADA") return { permitir: false };
  if (p.situacaoAcesso === "SEM_ACESSO" || p.situacaoAcesso === "CONVIDADA") {
    return origem === "google" ? { permitir: true, ativarPeloGoogle: true } : { permitir: false };
  }
  return { permitir: true, ativarPeloGoogle: false };
}

export type Area = "atendimento" | "portal" | "primeiro-acesso" | "acesso-em-analise" | "acesso-nao-aprovado";

const TELA_DE_ESPERA: Partial<Record<SituacaoAcesso, Area>> = {
  PRIMEIRO_ACESSO: "primeiro-acesso",
  AGUARDANDO_APROVACAO: "acesso-em-analise",
  RECUSADA: "acesso-nao-aprovado",
};

/** Área inicial da pessoa logada, ou null se ela não pode estar logada. */
export function areaDaPessoa(p: EstadoPessoa): Area | null {
  if (p.excluida || p.situacaoAcesso === "BLOQUEADA") return null;
  const espera = TELA_DE_ESPERA[p.situacaoAcesso];
  if (espera) return espera;
  if (p.situacaoAcesso !== "ATIVA") return null;
  return p.tipo === "AGENTE" ? "atendimento" : p.tipo === "CLIENTE" ? "portal" : null;
}

/**
 * Para onde mandar quem tenta abrir uma área. null = pode ficar.
 * Quem está em primeiro acesso, aguardando ou recusado só vê a própria tela de espera.
 */
export function redirecionamentoPara(p: EstadoPessoa | null, areaPedida: Area): string | null {
  if (!p) return "/entrar";
  const area = areaDaPessoa(p);
  if (!area) return "/entrar";
  return area === areaPedida ? null : `/${area}`;
}
