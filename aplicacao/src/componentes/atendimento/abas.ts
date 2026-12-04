/**
 * Abas do atendimento (D-051, especificação 04, seção 4.2): lógica pura, sem navegador nem servidor.
 * A primeira aba é fixa e mostra a última página "geral" (lista, configurações...); cada ticket aberto vira uma aba.
 * O estado fica no navegador da pessoa (conveniência): se sumir, só se perdem as abas.
 */

export interface Aba {
  numero: number;
  /** "#123 - assunto"; vazio até a página do ticket informar o assunto. */
  assunto: string;
}

export interface EstadoAbas {
  abas: Aba[];
  /** Última página que não é de ticket, para a primeira aba voltar a ela. */
  geral: string;
}

export const LIMITE_ABAS = 10;
export const ASSUNTO_MAX_ABA = 60;
export const ESTADO_INICIAL: EstadoAbas = { abas: [], geral: "/atendimento" };

// D-111: a empresa e o solicitante abertos de dentro do ticket continuam na aba dele.
const ROTA_TICKET = /^\/atendimento\/tickets\/(\d{1,9})(?:\/(?:empresa|pessoa\/[0-9a-f-]{36}))?$/;

/** Número do ticket se o caminho for a página de um ticket; senão null. */
export function numeroDaRota(caminho: string): number | null {
  const m = ROTA_TICKET.exec(caminho);
  return m ? Number(m[1]) : null;
}

/** Abre (ou atualiza o assunto de) uma aba. Não duplica; passando do limite, fecha a mais antiga. */
export function abrirAba(estado: EstadoAbas, numero: number, assunto?: string): EstadoAbas {
  const texto = (assunto ?? "").trim().slice(0, ASSUNTO_MAX_ABA);
  const existente = estado.abas.find((a) => a.numero === numero);
  if (existente) {
    if (!texto || texto === existente.assunto) return estado;
    return { ...estado, abas: estado.abas.map((a) => (a.numero === numero ? { ...a, assunto: texto } : a)) };
  }
  const abas = [...estado.abas, { numero, assunto: texto }];
  return { ...estado, abas: abas.slice(Math.max(0, abas.length - LIMITE_ABAS)) };
}

/** Fecha a aba e diz para qual ticket ir se ela era a ativa: a da direita, senão a da esquerda, senão nenhuma. */
export function fecharAba(estado: EstadoAbas, numero: number): { estado: EstadoAbas; vizinha: number | null } {
  const i = estado.abas.findIndex((a) => a.numero === numero);
  if (i < 0) return { estado, vizinha: null };
  const abas = estado.abas.filter((a) => a.numero !== numero);
  const vizinha = abas[i]?.numero ?? abas[i - 1]?.numero ?? null;
  return { estado: { ...estado, abas }, vizinha };
}

/** Guarda a última página geral (só caminhos internos do atendimento). */
export function registrarGeral(estado: EstadoAbas, endereco: string): EstadoAbas {
  if (!endereco.startsWith("/atendimento") || numeroDaRota(endereco.split("?")[0]) !== null || endereco === estado.geral) return estado;
  return { ...estado, geral: endereco.slice(0, 500) };
}

/** Lê o JSON guardado no navegador; qualquer coisa estranha vira o estado inicial (nunca quebra a tela). */
export function lerEstado(bruto: string | null): EstadoAbas {
  if (!bruto) return ESTADO_INICIAL;
  try {
    const dado = JSON.parse(bruto) as Partial<EstadoAbas>;
    const abas = Array.isArray(dado.abas)
      ? dado.abas
          .filter((a): a is Aba => !!a && Number.isInteger(a.numero) && a.numero > 0 && typeof a.assunto === "string")
          .map((a) => ({ numero: a.numero, assunto: a.assunto.slice(0, ASSUNTO_MAX_ABA) }))
      : [];
    const unicas = abas.filter((a, i) => abas.findIndex((b) => b.numero === a.numero) === i).slice(-LIMITE_ABAS);
    const geral = typeof dado.geral === "string" && dado.geral.startsWith("/atendimento") ? dado.geral.slice(0, 500) : ESTADO_INICIAL.geral;
    return { abas: unicas, geral };
  } catch {
    return ESTADO_INICIAL;
  }
}

/** Nome da primeira aba conforme a página geral em que a pessoa está. */
export function rotuloGeral(endereco: string): string {
  const caminho = endereco.split("?")[0];
  if (caminho.startsWith("/atendimento/tickets")) return "Tickets";
  if (caminho.startsWith("/atendimento/agendamentos")) return "Agendamentos"; // D-081
  if (caminho.startsWith("/atendimento/dashboard")) return "Dashboard";
  if (caminho.startsWith("/atendimento/perfil")) return "Perfil";
  if (caminho.startsWith("/atendimento/configuracoes") || caminho.startsWith("/atendimento/organizacoes") || caminho.startsWith("/atendimento/pessoas")) {
    return "Configurações";
  }
  return "Início";
}
