import "server-only";
import { autenticacao } from "@/lib/autenticacao";
import { banco } from "@/lib/banco";
import { enviarEmail } from "@/lib/email";
import { emailValido } from "@/lib/validacao";
import { emailDeAgentePermitido, MENSAGEM_EMAIL_AGENTE } from "./google";
import { problemaDoNome } from "./meus-dados-regras";

/**
 * Meus dados (D-077): a própria pessoa troca nome, e-mail de login e senha. Quem chama passa o id da sessão, nunca um id
 * vindo do formulário. E-mail e senha exigem a senha atual: quem só entra com o Google não tem senha e não troca nenhum dos
 * dois (o e-mail dela é o da conta Google). Nome e foto que vêm do Google: dados-google.ts.
 */

export type ResultadoMeusDados = { ok: string } | { erros: Partial<Record<"nome" | "email" | "senhaAtual" | "novaSenha" | "confirmacao", string>> };

const SENHA_MIN = 10;
const SENHA_MAX = 128;

async function pessoaAtiva(pessoaId: string) {
  const pessoa = await banco.pessoa.findFirst({
    where: { id: pessoaId, excluidoEm: null, situacaoAcesso: "ATIVA" },
    select: { id: true, nome: true, email: true, tipo: true, contas: { select: { provedor: true, senha: true } } },
  });
  if (!pessoa) throw new Error("Pessoa sem acesso ativo.");
  return pessoa;
}

function hashDaSenha(contas: { provedor: string; senha: string | null }[]): string | null {
  return contas.find((c) => c.provedor === "credential" && c.senha)?.senha ?? null;
}

/** A pessoa tem senha (pode trocar e-mail e senha) ou só entra com o Google. */
export async function temSenha(pessoaId: string): Promise<boolean> {
  return (await banco.contaAcesso.count({ where: { pessoaId, provedor: "credential", senha: { not: null } } })) > 0;
}

async function senhaConfere(hash: string, senha: string): Promise<boolean> {
  if (!senha) return false;
  const contexto = await autenticacao.$context;
  return contexto.password.verify({ hash, password: senha });
}

export async function alterarMeuNome(pessoaId: string, nomeBruto: string): Promise<ResultadoMeusDados> {
  const problema = problemaDoNome(nomeBruto);
  if (problema) return { erros: { nome: problema } };
  await pessoaAtiva(pessoaId);
  await banco.pessoa.update({ where: { id: pessoaId }, data: { nome: nomeBruto.trim().replace(/\s+/g, " ") } });
  return { ok: "Nome atualizado." };
}

/**
 * Troca o e-mail de login, com a senha atual. A senha continua valendo com o e-mail novo; o vínculo com o Google (que era do
 * e-mail antigo) sai, e as outras sessões caem. O e-mail antigo recebe um aviso. Agente só com e-mail do domínio (D-035).
 */
export async function alterarMeuEmail(
  pessoaId: string,
  sessaoAtualId: string,
  emailBruto: string,
  senhaAtual: string,
): Promise<ResultadoMeusDados> {
  const pessoa = await pessoaAtiva(pessoaId);
  const hash = hashDaSenha(pessoa.contas);
  if (!hash) return { erros: { email: "Você entra com o Google: o e-mail é o da sua conta Google e não muda aqui." } };
  const email = emailBruto.trim().toLowerCase();
  if (!emailValido(email)) return { erros: { email: "E-mail inválido." } };
  if (email === pessoa.email) return { erros: { email: "Este já é o seu e-mail." } };
  if (pessoa.tipo === "AGENTE" && !emailDeAgentePermitido(email)) return { erros: { email: MENSAGEM_EMAIL_AGENTE } };
  if (!(await senhaConfere(hash, senhaAtual))) return { erros: { senhaAtual: "Senha atual incorreta." } };
  if (await banco.pessoa.findFirst({ where: { email, id: { not: pessoaId } }, select: { id: true } })) {
    return { erros: { email: "Este e-mail já está em uso." } };
  }
  try {
    await banco.$transaction([
      banco.pessoa.update({ where: { id: pessoaId }, data: { email, emailVerificado: false } }),
      banco.contaAcesso.deleteMany({ where: { pessoaId, provedor: { not: "credential" } } }),
      banco.sessao.deleteMany({ where: { pessoaId, id: { not: sessaoAtualId } } }),
      banco.historicoAcesso.create({
        data: { evento: "EMAIL_LOGIN_ALTERADO", autorId: pessoaId, pessoaAlvoId: pessoaId, antes: { email: pessoa.email }, depois: { email } },
      }),
    ]);
  } catch (erro) {
    if (erro instanceof Error && "code" in erro && erro.code === "P2002") return { erros: { email: "Este e-mail já está em uso." } };
    throw erro;
  }
  if (pessoa.email) {
    void enviarEmail({
      para: pessoa.email,
      assunto: "Seu e-mail de acesso foi alterado – Central de Chamados",
      texto:
        `Olá, ${pessoa.nome}.\n\nO e-mail de acesso da sua conta na Central de Chamados foi trocado para ${email}.\n` +
        "Se não foi você, fale com a equipe do Conciliador Contábil.",
    }).catch((erro) => console.error("Falha ao avisar troca de e-mail", erro));
  }
  return { ok: "E-mail atualizado. Use o novo endereço no próximo login." };
}

/** Troca a senha com a senha atual. As outras sessões caem (a atual continua). */
export async function alterarMinhaSenha(
  pessoaId: string,
  sessaoAtualId: string,
  senhaAtual: string,
  novaSenha: string,
  confirmacao: string,
): Promise<ResultadoMeusDados> {
  const pessoa = await pessoaAtiva(pessoaId);
  const hash = hashDaSenha(pessoa.contas);
  if (!hash) return { erros: { senhaAtual: "Você entra com o Google e não tem senha neste sistema." } };
  if (novaSenha.length < SENHA_MIN) return { erros: { novaSenha: `A nova senha precisa de pelo menos ${SENHA_MIN} caracteres.` } };
  if (novaSenha.length > SENHA_MAX) return { erros: { novaSenha: `A nova senha pode ter até ${SENHA_MAX} caracteres.` } };
  if (novaSenha !== confirmacao) return { erros: { confirmacao: "A confirmação não é igual à nova senha." } };
  if (!(await senhaConfere(hash, senhaAtual))) return { erros: { senhaAtual: "Senha atual incorreta." } };
  if (novaSenha === senhaAtual) return { erros: { novaSenha: "A nova senha precisa ser diferente da atual." } };
  const contexto = await autenticacao.$context;
  const novoHash = await contexto.password.hash(novaSenha);
  await banco.$transaction([
    banco.contaAcesso.updateMany({ where: { pessoaId, provedor: "credential" }, data: { senha: novoHash } }),
    banco.sessao.deleteMany({ where: { pessoaId, id: { not: sessaoAtualId } } }),
    banco.historicoAcesso.create({ data: { evento: "SENHA_ALTERADA", autorId: pessoaId, pessoaAlvoId: pessoaId } }),
  ]);
  return { ok: "Senha alterada. As outras sessões abertas foram encerradas." };
}
