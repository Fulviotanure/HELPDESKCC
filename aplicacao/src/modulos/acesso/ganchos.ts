import "server-only";
import { banco } from "@/lib/banco";
import { decidirCriacaoSessao, type OrigemSessao } from "./entrada";
import { aplicarDadosDoGoogle } from "./dados-google";
import { classificarContaGoogle, lerDeclaracoesIdToken, lerPerfilIdToken } from "./google";

/**
 * Lógica dos ganchos do Better Auth (src/lib/autenticacao.ts), separada para ser testada com o banco.
 */

/** Caminho da rota do Better Auth → origem da sessão. */
export function origemDoCaminho(caminho: string | undefined): OrigemSessao {
  if (caminho === "/callback/:id") return "google";
  if (caminho === "/sign-in/email") return "senha";
  return "outra";
}

/**
 * Roda antes de criar qualquer sessão. Devolve false para recusar. Quem estava SEM_ACESSO ou CONVIDADA e entrou
 * pelo Google vira ATIVA (mantém perfil e vínculos — critério 17), e os convites pendentes deixam de valer.
 */
export async function antesDeCriarSessao(pessoaId: string, caminho: string | undefined): Promise<boolean> {
  const pessoa = await banco.pessoa.findUnique({
    where: { id: pessoaId },
    select: { situacaoAcesso: true, tipo: true, excluidoEm: true },
  });
  if (!pessoa) return false;
  const decisao = decidirCriacaoSessao(
    { situacaoAcesso: pessoa.situacaoAcesso, tipo: pessoa.tipo, excluida: Boolean(pessoa.excluidoEm) },
    origemDoCaminho(caminho),
  );
  if (!decisao.permitir) return false;

  // Agente que entra pelo Google precisa ser, a cada login, conta do Google Workspace do domínio (e-mail verificado +
  // hd). Uma conta Google pessoal com o mesmo endereço não entra como agente. A conta usada é a atualizada agora no
  // retorno do Google (o Better Auth grava o id_token antes de criar a sessão).
  const peloGoogle = origemDoCaminho(caminho) === "google";
  const conta = peloGoogle
    ? await banco.contaAcesso.findFirst({
        where: { pessoaId, provedor: "google" },
        orderBy: { atualizadoEm: "desc" },
        select: { tokenIdentidade: true },
      })
    : null;
  if (peloGoogle && pessoa.tipo === "AGENTE") {
    if (classificarContaGoogle(lerDeclaracoesIdToken(conta?.tokenIdentidade)) !== "AGENTE") return false;
  }
  // Nome vazio e foto do Google (D-077): sem esperar, para não atrasar o login; falha só fica no log.
  if (peloGoogle && conta) {
    void aplicarDadosDoGoogle(pessoaId, lerPerfilIdToken(conta.tokenIdentidade)).catch((erro) => console.error("Dados do Google", erro));
  }
  if (decisao.ativarPeloGoogle) {
    await banco.$transaction([
      banco.pessoa.update({ where: { id: pessoaId }, data: { situacaoAcesso: "ATIVA", emailVerificado: true } }),
      banco.convite.updateMany({
        where: { pessoaId, usadoEm: null, invalidadoEm: null },
        data: { invalidadoEm: new Date() },
      }),
      banco.historicoAcesso.create({
        data: {
          evento: "ACESSO_ATIVADO_GOOGLE",
          pessoaAlvoId: pessoaId,
          autorId: pessoaId,
          antes: { situacaoAcesso: pessoa.situacaoAcesso },
          depois: { situacaoAcesso: "ATIVA" },
        },
      }),
    ]);
  }
  return true;
}
