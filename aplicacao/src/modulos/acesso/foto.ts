import "server-only";
import { banco } from "@/lib/banco";
import { ErroValidacao } from "@/lib/erros";
import { problemaDaFoto, tipoDaFoto } from "./foto-regras";

/**
 * Foto de perfil do agente (D-069). Cada pessoa só mexe na própria (quem chama passa o id da sessão, nunca um id
 * vindo do formulário). O conteúdo é conferido aqui pelos bytes; o banco confere tamanho e tipo de novo.
 */

export async function salvarFoto(pessoaId: string, bytes: Uint8Array): Promise<void> {
  const problema = problemaDaFoto(bytes);
  if (problema) throw new ErroValidacao(problema);
  const tipo = tipoDaFoto(bytes)!;
  const dados = Buffer.from(bytes);
  await banco.fotoPessoa.upsert({
    where: { pessoaId },
    create: { pessoaId, tipo, dados, origem: "ENVIADA" },
    update: { tipo, dados, origem: "ENVIADA", atualizadaEm: new Date() },
  });
}

/** Remover vale também para a foto do Google: ela não volta sozinha no próximo login (D-077). */
export async function removerFoto(pessoaId: string): Promise<void> {
  await banco.$transaction([
    banco.fotoPessoa.deleteMany({ where: { pessoaId } }),
    banco.pessoa.update({ where: { id: pessoaId }, data: { fotoGoogleRecusada: true } }),
  ]);
}

/**
 * Só entrega a foto de agente que continua ativo: pessoa excluída, bloqueada ou que deixou de ser agente não tem a foto lida
 * por endereço (auditoria da fase 5, B1). A exclusão da pessoa também apaga a foto (`excluirPessoa`).
 */
export async function lerFoto(pessoaId: string): Promise<{ tipo: string; dados: Buffer; atualizadaEm: Date } | null> {
  return banco.fotoPessoa
    .findFirst({
      where: { pessoaId, pessoa: { excluidoEm: null, tipo: "AGENTE", situacaoAcesso: { notIn: ["BLOQUEADA", "RECUSADA"] } } },
      select: { tipo: true, dados: true, atualizadaEm: true },
    })
    .then((f) => (f ? { ...f, dados: Buffer.from(f.dados) } : null));
}

/** Endereço da foto (com a versão, para o navegador trocar a imagem na hora) ou null se a pessoa não tem foto. */
export async function enderecoDaFoto(pessoaId: string): Promise<string | null> {
  const f = await banco.fotoPessoa.findUnique({ where: { pessoaId }, select: { atualizadaEm: true } });
  return f ? `/atendimento/perfil/foto/${pessoaId}?v=${f.atualizadaEm.getTime()}` : null;
}
