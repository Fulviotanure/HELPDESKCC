import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { autenticacao, urlBase } from "@/lib/autenticacao";
import { banco } from "@/lib/banco";
import { enviarEmail } from "@/lib/email";
import { ErroValidacao } from "@/lib/erros";
import { ErroPermissao, garantirPermissao, motivoParaNaoGerenciarPessoa } from "@/modulos/permissoes/regras";
import { emailDeAgentePermitido, MENSAGEM_EMAIL_AGENTE } from "./google";
import type { PessoaLogada } from "./sessao";

/**
 * Convite com senha (D-024; especificação 4.1; critério 1).
 * Token aleatório de 256 bits enviado só por e-mail; o banco guarda apenas o SHA-256. Validade de 72 h, uso único;
 * reenviar invalida o anterior.
 */

export const VALIDADE_CONVITE_HORAS = 72;

export function hashDoToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function enviarConvite(autor: PessoaLogada, pessoaId: string): Promise<void> {
  garantirPermissao(autor, "pessoas.convidar");
  if (!/^[0-9a-f-]{36}$/i.test(pessoaId)) throw new ErroValidacao("Pessoa não encontrada.");
  const pessoa = await banco.pessoa.findUnique({
    where: { id: pessoaId },
    include: { perfilAcesso: { include: { permissoes: true } } },
  });
  if (!pessoa || pessoa.excluidoEm) throw new ErroValidacao("Pessoa não encontrada.");
  if (!pessoa.email) throw new ErroValidacao("Cadastre o e-mail da pessoa antes de convidar.");
  if (!pessoa.perfilAcesso || !pessoa.tipo) throw new ErroValidacao("Defina o perfil de acesso antes de convidar.");
  if (pessoa.situacaoAcesso !== "SEM_ACESSO" && pessoa.situacaoAcesso !== "CONVIDADA") {
    throw new ErroValidacao("Esta pessoa já tem acesso ou está em outra situação.");
  }
  // Convidar é dar acesso com o perfil atual: exige gerenciar a pessoa (D-033 e proteção 4).
  garantirPermissao(autor, pessoa.tipo === "AGENTE" ? "pessoas.cadastrar_agente" : "pessoas.cadastrar_cliente");
  const motivo = motivoParaNaoGerenciarPessoa({
    autorId: autor.id,
    permissoesDoAutor: autor.permissoes,
    pessoaAlvoId: pessoa.id,
    permissoesDoPerfilAtual: pessoa.perfilAcesso.permissoes.map((p) => p.chave),
  });
  if (motivo) throw new ErroPermissao(motivo);
  if (pessoa.tipo === "AGENTE" && !emailDeAgentePermitido(pessoa.email)) throw new ErroValidacao(MENSAGEM_EMAIL_AGENTE);

  const token = randomBytes(32).toString("base64url");
  const agora = new Date();
  await banco.$transaction(async (tx) => {
    // Condicional: se um aceite terminou no meio do caminho (pessoa já ATIVA), o reenvio não a devolve a CONVIDADA.
    const marcada = await tx.pessoa.updateMany({
      where: { id: pessoa.id, excluidoEm: null, situacaoAcesso: { in: ["SEM_ACESSO", "CONVIDADA"] } },
      data: { situacaoAcesso: "CONVIDADA" },
    });
    if (marcada.count !== 1) throw new ErroValidacao("Esta pessoa já tem acesso ou está em outra situação.");
    await tx.convite.updateMany({
      where: { pessoaId: pessoa.id, usadoEm: null, invalidadoEm: null },
      data: { invalidadoEm: agora },
    });
    await tx.convite.create({
      data: {
        pessoaId: pessoa.id,
        tokenHash: hashDoToken(token),
        expiraEm: new Date(agora.getTime() + VALIDADE_CONVITE_HORAS * 3600 * 1000),
        criadoPorId: autor.id,
      },
    });
    await tx.historicoAcesso.create({
      data: { evento: "CONVITE_ENVIADO", autorId: autor.id, pessoaAlvoId: pessoa.id, antes: { situacaoAcesso: pessoa.situacaoAcesso } },
    });
  });

  const url = `${urlBase()}/convite/${token}`;
  await enviarEmail({
    para: pessoa.email,
    assunto: "Seu acesso à Central de Chamados – Conciliador Contábil",
    texto:
      `Olá, ${pessoa.nome}.\n\n${autor.nome} convidou você para a Central de Chamados do Conciliador Contábil.\n` +
      `Para criar sua senha e entrar, acesse o link abaixo (válido por ${VALIDADE_CONVITE_HORAS} horas, uso único):\n${url}\n\n` +
      "Se você não esperava este convite, ignore este e-mail.",
  });
}

export type ConsultaConvite = { valido: true; nome: string; email: string } | { valido: false };

export async function consultarConvite(token: string): Promise<ConsultaConvite> {
  if (!token || token.length > 100) return { valido: false };
  const convite = await banco.convite.findUnique({
    where: { tokenHash: hashDoToken(token) },
    include: { pessoa: { select: { nome: true, email: true, situacaoAcesso: true, excluidoEm: true } } },
  });
  if (
    !convite ||
    convite.usadoEm ||
    convite.invalidadoEm ||
    convite.expiraEm <= new Date() ||
    convite.pessoa.excluidoEm ||
    convite.pessoa.situacaoAcesso !== "CONVIDADA" ||
    !convite.pessoa.email
  ) {
    return { valido: false };
  }
  return { valido: true, nome: convite.pessoa.nome, email: convite.pessoa.email };
}

/** Aceita o convite: cria a senha e ativa a pessoa. Devolve o e-mail para o login em seguida. */
export async function aceitarConvite(token: string, senha: string): Promise<string> {
  if (senha.length < 10 || senha.length > 128) throw new ErroValidacao("A senha precisa ter de 10 a 128 caracteres.");
  // Confere o token antes de calcular o hash da senha (caro): token inválido não gasta processamento.
  if (!(await consultarConvite(token)).valido) throw new ErroValidacao("Este convite é inválido, já foi usado ou expirou.");
  const contexto = await autenticacao.$context;
  const hashSenha = await contexto.password.hash(senha);
  const agora = new Date();

  return banco.$transaction(async (tx) => {
    const convite = await tx.convite.findUnique({ where: { tokenHash: hashDoToken(token) } });
    if (!convite) throw new ErroValidacao("Convite inválido.");
    // Marca como usado só se ainda valer: garante uso único mesmo com dois envios simultâneos.
    const marcado = await tx.convite.updateMany({
      where: { id: convite.id, usadoEm: null, invalidadoEm: null, expiraEm: { gt: agora } },
      data: { usadoEm: agora },
    });
    const pessoa = await tx.pessoa.findUnique({ where: { id: convite.pessoaId } });
    if (marcado.count !== 1 || !pessoa || pessoa.excluidoEm || pessoa.situacaoAcesso !== "CONVIDADA" || !pessoa.email) {
      throw new ErroValidacao("Este convite é inválido, já foi usado ou expirou.");
    }

    const credencial = await tx.contaAcesso.findFirst({ where: { pessoaId: pessoa.id, provedor: "credential" } });
    if (credencial) {
      await tx.contaAcesso.update({ where: { id: credencial.id }, data: { senha: hashSenha } });
    } else {
      await tx.contaAcesso.create({
        data: { pessoaId: pessoa.id, provedor: "credential", idContaProvedor: pessoa.id, senha: hashSenha },
      });
    }
    await tx.pessoa.update({ where: { id: pessoa.id }, data: { situacaoAcesso: "ATIVA", emailVerificado: true } });
    await tx.historicoAcesso.create({
      data: {
        evento: "CONVITE_ACEITO",
        autorId: pessoa.id,
        pessoaAlvoId: pessoa.id,
        antes: { situacaoAcesso: "CONVIDADA" },
        depois: { situacaoAcesso: "ATIVA" },
      },
    });
    return pessoa.email;
  });
}
