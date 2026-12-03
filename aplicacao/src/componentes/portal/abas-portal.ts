import { ASSUNTO_MAX_ABA, abrirAba, type EstadoAbas, fecharAba, LIMITE_ABAS } from "@/componentes/atendimento/abas";

/**
 * Abas do portal (D-091): a primeira mostra a última página geral (Início, Meus chamados, Abrir chamado, Meus dados) e cada
 * chamado aberto vira uma aba. Mesma lógica das abas do atendimento (abrirAba e fecharAba são reaproveitadas); só mudam as
 * rotas e o texto. O estado fica no navegador da pessoa.
 */
export { abrirAba, fecharAba };
export type { EstadoAbas };

export const ESTADO_INICIAL_PORTAL: EstadoAbas = { abas: [], geral: "/portal" };
const ROTA_CHAMADO = /^\/portal\/chamados\/(\d{1,9})$/;

/** Número do chamado se o caminho for a página de um chamado do portal; senão null (novo e lista não contam). */
export function numeroDaRotaPortal(caminho: string): number | null {
  const m = ROTA_CHAMADO.exec(caminho);
  return m ? Number(m[1]) : null;
}

/** Guarda a última página geral do portal. */
export function registrarGeralPortal(estado: EstadoAbas, endereco: string): EstadoAbas {
  if (!endereco.startsWith("/portal") || numeroDaRotaPortal(endereco.split("?")[0]) !== null || endereco === estado.geral) return estado;
  return { ...estado, geral: endereco.slice(0, 500) };
}

export function lerEstadoPortal(bruto: string | null): EstadoAbas {
  if (!bruto) return ESTADO_INICIAL_PORTAL;
  try {
    const dado = JSON.parse(bruto) as Partial<EstadoAbas>;
    const abas = Array.isArray(dado.abas)
      ? dado.abas
          .filter((a) => !!a && Number.isInteger(a.numero) && a.numero > 0 && typeof a.assunto === "string")
          .map((a) => ({ numero: a.numero, assunto: a.assunto.slice(0, ASSUNTO_MAX_ABA) }))
      : [];
    const unicas = abas.filter((a, i) => abas.findIndex((b) => b.numero === a.numero) === i).slice(-LIMITE_ABAS);
    const geral = typeof dado.geral === "string" && dado.geral.startsWith("/portal") ? dado.geral.slice(0, 500) : ESTADO_INICIAL_PORTAL.geral;
    return { abas: unicas, geral };
  } catch {
    return ESTADO_INICIAL_PORTAL;
  }
}

/** Nome e ícone da primeira aba conforme a página geral. */
export function rotuloGeralPortal(endereco: string): { rotulo: string; icone: "inicio" | "mensagem" | "mais" | "pessoa" | "empresa" } {
  const caminho = endereco.split("?")[0];
  if (caminho.startsWith("/portal/chamados/novo")) return { rotulo: "Abrir chamado", icone: "mais" };
  if (caminho.startsWith("/portal/chamados")) return { rotulo: "Meus chamados", icone: "mensagem" };
  if (caminho.startsWith("/portal/meus-dados")) return { rotulo: "Meus dados", icone: "pessoa" };
  if (caminho.startsWith("/portal/empresa")) return { rotulo: "Empresa", icone: "empresa" };
  if (caminho.startsWith("/portal/pessoas")) return { rotulo: "Pessoas", icone: "pessoa" };
  return { rotulo: "Início", icone: "inicio" };
}
