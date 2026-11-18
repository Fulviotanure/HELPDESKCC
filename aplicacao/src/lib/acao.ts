import "server-only";
import { refresh } from "next/cache";
import type { EstadoFormulario } from "@/componentes/formulario";
import { ErroValidacao } from "@/lib/erros";
import { ErroPermissao } from "@/modulos/permissoes/regras";

/**
 * Executa uma ação de formulário: erros de regra viram mensagem na tela; outros erros sobem.
 * Em caso de sucesso atualiza a página (refresh) e devolve a mensagem.
 */
export async function executarAcao(sucesso: string, acao: () => Promise<unknown>): Promise<EstadoFormulario> {
  try {
    await acao();
  } catch (erro) {
    if (erro instanceof ErroValidacao || erro instanceof ErroPermissao) return { erro: erro.message };
    throw erro;
  }
  refresh();
  return { ok: sucesso };
}

export function texto(dados: FormData, campo: string): string {
  const v = dados.get(campo);
  return typeof v === "string" ? v.trim() : "";
}
