import "server-only";
import { headers } from "next/headers";
import { forbidden, redirect } from "next/navigation";
import { cache } from "react";
import type { SituacaoAcesso, TipoPessoa } from "@/generated/prisma/enums";
import { autenticacao } from "@/lib/autenticacao";
import { banco } from "@/lib/banco";
import type { ChavePermissao } from "@/modulos/permissoes/catalogo";
import { type Area, type EstadoPessoa, redirecionamentoPara } from "./entrada";

/**
 * Camada única de acesso à sessão (D-012: regra no servidor). Toda página e toda ação de área logada passa por
 * exigirArea / exigirPermissao. A pessoa e as permissões são lidas do banco a cada requisição (sem cache em cookie),
 * para que bloqueio e troca de perfil valham na hora.
 */

export interface PessoaLogada {
  id: string;
  nome: string;
  email: string | null;
  imagem: string | null;
  tipo: TipoPessoa | null;
  situacaoAcesso: SituacaoAcesso;
  perfilAcessoId: string | null;
  perfilNome: string | null;
  perfilSistema: boolean;
  permissoes: ReadonlySet<string>;
  excluida: boolean;
}

export function estadoDe(p: PessoaLogada): EstadoPessoa {
  return { situacaoAcesso: p.situacaoAcesso, tipo: p.tipo, excluida: p.excluida };
}

export async function carregarPessoaLogada(pessoaId: string): Promise<PessoaLogada | null> {
  const pessoa = await banco.pessoa.findUnique({
    where: { id: pessoaId },
    include: { perfilAcesso: { include: { permissoes: { select: { chave: true } } } } },
  });
  if (!pessoa) return null;
  // Permissões só valem para quem está ATIVO; nas telas de espera a pessoa não tem nenhuma.
  const ativa = pessoa.situacaoAcesso === "ATIVA" && !pessoa.excluidoEm;
  return {
    id: pessoa.id,
    nome: pessoa.nome,
    email: pessoa.email,
    imagem: pessoa.imagem,
    tipo: pessoa.tipo,
    situacaoAcesso: pessoa.situacaoAcesso,
    perfilAcessoId: pessoa.perfilAcessoId,
    perfilNome: pessoa.perfilAcesso?.nome ?? null,
    perfilSistema: pessoa.perfilAcesso?.sistema ?? false,
    permissoes: new Set(ativa ? (pessoa.perfilAcesso?.permissoes.map((p) => p.chave) ?? []) : []),
    excluida: Boolean(pessoa.excluidoEm),
  };
}

/** Pessoa da sessão atual, ou null. Deduplicada por renderização. */
export const obterPessoaLogada = cache(async (): Promise<PessoaLogada | null> => {
  const sessao = await autenticacao.api.getSession({ headers: await headers() });
  if (!sessao) return null;
  return carregarPessoaLogada(sessao.user.id);
});

/** Garante que a pessoa pode estar nesta área; senão redireciona (entrar, tela de espera ou a outra área). */
export async function exigirArea(area: Area): Promise<PessoaLogada> {
  const pessoa = await obterPessoaLogada();
  const destino = redirecionamentoPara(pessoa ? estadoDe(pessoa) : null, area);
  if (destino || !pessoa) redirect(destino ?? "/entrar");
  return pessoa;
}

/**
 * Portal do cliente: cliente ativo, ou agente ativo com a permissão portal.usar_como_cliente (D-048), que usa o
 * portal como solicitante. Os demais seguem o redirecionamento normal (exigirArea).
 */
export async function exigirPortal(): Promise<PessoaLogada> {
  const pessoa = await obterPessoaLogada();
  if (pessoa && agenteNoPortal(pessoa)) return pessoa;
  return exigirArea("portal");
}

/** Agente que pode usar o portal como solicitante (D-048): ativo, não excluído e com portal.usar_como_cliente. */
export function agenteNoPortal(p: Pick<PessoaLogada, "tipo" | "situacaoAcesso" | "excluida" | "permissoes">): boolean {
  return p.tipo === "AGENTE" && p.situacaoAcesso === "ATIVA" && !p.excluida && p.permissoes.has("portal.usar_como_cliente");
}

/** Agente ativo com a permissão; senão 403. Use no início de toda página e ação protegida. */
export async function exigirPermissao(chave: ChavePermissao): Promise<PessoaLogada> {
  const pessoa = await exigirArea("atendimento");
  if (!pessoa.permissoes.has(chave)) forbidden();
  return pessoa;
}

/** Agente ativo com pelo menos uma das permissões; senão 403. */
export async function exigirAlgumaPermissao(chaves: readonly ChavePermissao[]): Promise<PessoaLogada> {
  const pessoa = await exigirArea("atendimento");
  if (!chaves.some((c) => pessoa.permissoes.has(c))) forbidden();
  return pessoa;
}
