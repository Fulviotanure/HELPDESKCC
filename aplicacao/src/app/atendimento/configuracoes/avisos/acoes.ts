"use server";
import { refresh } from "next/cache";
import type { EstadoFormulario } from "@/componentes/formulario";
import { executarAcao, texto } from "@/lib/acao";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { criarAviso, criarLink, excluirAviso, excluirLink } from "@/modulos/inicio/servico";

// Avisos e links úteis da página inicial (D-051). As regras ficam em src/modulos/inicio/servico.ts.

export async function acaoCriarAviso(_e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const autor = await exigirPermissao("avisos.gerenciar");
  const valores = { titulo: texto(dados, "titulo"), texto: String(dados.get("texto") ?? ""), validoAte: texto(dados, "validoAte") };
  const r = await executarAcao("Aviso publicado.", () => criarAviso(autor, valores));
  return r.erro ? { ...r, valores } : r;
}

export async function acaoExcluirAviso(id: string): Promise<void> {
  const autor = await exigirPermissao("avisos.gerenciar");
  await excluirAviso(autor, id);
  refresh();
}

export async function acaoCriarLink(_e: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const autor = await exigirPermissao("avisos.gerenciar");
  const valores = { nome: texto(dados, "nome"), url: texto(dados, "url"), descricao: texto(dados, "descricao"), ordem: texto(dados, "ordem") };
  const r = await executarAcao("Link adicionado.", () => criarLink(autor, valores));
  return r.erro ? { ...r, valores } : r;
}

export async function acaoExcluirLink(id: string): Promise<void> {
  const autor = await exigirPermissao("avisos.gerenciar");
  await excluirLink(autor, id);
  refresh();
}
