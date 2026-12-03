import "server-only";
import { headers } from "next/headers";
import { refresh } from "next/cache";
import type { EstadoFormulario } from "@/componentes/formulario";
import { autenticacao } from "@/lib/autenticacao";
import { alterarMeuEmail, alterarMeuNome, alterarMinhaSenha, type ResultadoMeusDados } from "./meus-dados";
import type { PessoaLogada } from "./sessao";

/**
 * Núcleo das ações de Meus dados (D-077), usado pelas ações do atendimento (aba Perfil) e do portal (Meus dados). Cada ação
 * chama a guarda da sua área e passa a pessoa daqui; a pessoa e a sessão vêm sempre do servidor, nunca do formulário. Senhas nunca voltam ao
 * formulário.
 */

export type CampoMeusDados = "nome" | "email" | "senha";

function texto(dados: FormData, campo: string): string {
  const v = dados.get(campo);
  return typeof v === "string" ? v : "";
}

function paraEstado(r: ResultadoMeusDados, valores: Record<string, string>): EstadoFormulario {
  if ("ok" in r) return { ok: r.ok };
  return { erros: r.erros as Record<string, string>, valores };
}

export async function executarMeusDados(pessoa: PessoaLogada, campo: CampoMeusDados, dados: FormData): Promise<EstadoFormulario> {
  if (campo === "nome") {
    const nome = texto(dados, "nome");
    const r = await alterarMeuNome(pessoa.id, nome);
    if ("ok" in r) refresh();
    return paraEstado(r, { nome });
  }
  const sessao = await autenticacao.api.getSession({ headers: await headers() });
  if (!sessao || sessao.user.id !== pessoa.id) return { erro: "Sua sessão terminou. Entre de novo." };
  if (campo === "email") {
    const email = texto(dados, "email");
    const r = await alterarMeuEmail(pessoa.id, sessao.session.id, email, texto(dados, "senhaAtual"));
    if ("ok" in r) refresh();
    return paraEstado(r, { email });
  }
  const r = await alterarMinhaSenha(pessoa.id, sessao.session.id, texto(dados, "senhaAtual"), texto(dados, "novaSenha"), texto(dados, "confirmacao"));
  return paraEstado(r, {});
}
