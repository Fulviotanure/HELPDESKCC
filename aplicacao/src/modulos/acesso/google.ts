/**
 * Classificação de quem entra pelo Google (D-027, critério 13).
 * Agente só com e-mail @conciliadorcontabil.com.br verificado pelo Google E declaração "hd" (domínio do Google
 * Workspace) igual ao domínio. Conta Google pessoal criada com esse endereço não tem "hd" e vira cliente.
 */

export const DOMINIO_AGENTES = "conciliadorcontabil.com.br";

export interface DeclaracoesGoogle {
  email: string | null;
  emailVerificado: boolean;
  hd: string | null;
}

/**
 * Lê as declarações do id_token do Google. O token chega ao servidor direto do endpoint de tokens do Google
 * (troca do código por TLS) e fica guardado em conta_acesso; não vem do navegador.
 */
export function lerDeclaracoesIdToken(idToken: string | null | undefined): DeclaracoesGoogle | null {
  if (!idToken) return null;
  const partes = idToken.split(".");
  if (partes.length !== 3) return null;
  try {
    const carga = JSON.parse(Buffer.from(partes[1], "base64url").toString("utf8")) as Record<string, unknown>;
    return {
      email: typeof carga.email === "string" ? carga.email.toLowerCase() : null,
      emailVerificado: carga.email_verified === true || carga.email_verified === "true",
      hd: typeof carga.hd === "string" ? carga.hd.toLowerCase() : null,
    };
  } catch {
    return null;
  }
}

/** Nome e endereço da foto do id_token do Google (D-077). Sem token ou ilegível: os dois vazios. */
export function lerPerfilIdToken(idToken: string | null | undefined): { nome: string | null; foto: string | null } {
  const partes = idToken?.split(".") ?? [];
  if (partes.length !== 3) return { nome: null, foto: null };
  try {
    const carga = JSON.parse(Buffer.from(partes[1], "base64url").toString("utf8")) as Record<string, unknown>;
    return { nome: typeof carga.name === "string" ? carga.name : null, foto: typeof carga.picture === "string" ? carga.picture : null };
  } catch {
    return { nome: null, foto: null };
  }
}

export function classificarContaGoogle(d: DeclaracoesGoogle | null): "AGENTE" | "CLIENTE" {
  if (!d || !d.email || !d.emailVerificado) return "CLIENTE";
  const dominioEmail = d.email.slice(d.email.lastIndexOf("@") + 1);
  return dominioEmail === DOMINIO_AGENTES && d.hd === DOMINIO_AGENTES ? "AGENTE" : "CLIENTE";
}

/** D-035: pessoa do tipo AGENTE só tem e-mail de login do domínio da empresa (cadastro, troca de e-mail, convite). */
export const MENSAGEM_EMAIL_AGENTE = `Agentes precisam de e-mail @${DOMINIO_AGENTES}.`;
export function emailDeAgentePermitido(email: string): boolean {
  return email.trim().toLowerCase().endsWith(`@${DOMINIO_AGENTES}`);
}
