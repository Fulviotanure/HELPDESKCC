import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { banco } from "@/lib/banco";
import { enviarEmail } from "@/lib/email";
import { decidirCriacaoSessao, type OrigemSessao } from "@/modulos/acesso/entrada";

/**
 * Better Auth – só o núcleo + Google (D-023, D-027). Nenhum plugin de organização, magic link, OTP, SSO etc.
 * Regras de quem entra ficam nos ganchos do banco (databaseHooks), que rodam em toda criação de sessão.
 * Especificação: documentacao/modulos/01_cadastros_e_acesso.md, seção 3.5.
 */

const SETE_DIAS = 60 * 60 * 24 * 7;

const googleConfigurado = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

function origemDaRequisicao(caminho: string | undefined): OrigemSessao {
  if (caminho === "/callback/:id") return "google";
  if (caminho === "/sign-in/email") return "senha";
  return "outra";
}

export const autenticacao = betterAuth({
  appName: "Central de Chamados – Conciliador Contábil",
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: prismaAdapter(banco, { provider: "postgresql" }),
  telemetry: { enabled: false },

  // Cadastro público, troca de e-mail, exclusão e vínculo manual de contas não existem neste sistema.
  disabledPaths: [
    "/sign-up/email",
    "/update-user",
    "/change-email",
    "/delete-user",
    "/link-social",
    "/unlink-account",
    "/send-verification-email",
    "/verify-email",
  ],

  user: {
    modelName: "pessoa",
    fields: {
      name: "nome",
      email: "email",
      emailVerified: "emailVerificado",
      image: "imagem",
      createdAt: "criadoEm",
      updatedAt: "atualizadoEm",
    },
    additionalFields: {
      situacaoAcesso: { type: "string", required: false, input: false },
      tipo: { type: "string", required: false, input: false },
      perfilAcessoId: { type: "string", required: false, input: false },
      excluidoEm: { type: "date", required: false, input: false },
    },
  },
  session: {
    modelName: "sessao",
    fields: {
      expiresAt: "expiraEm",
      token: "token",
      createdAt: "criadoEm",
      updatedAt: "atualizadoEm",
      ipAddress: "enderecoIp",
      userAgent: "agenteUsuario",
      userId: "pessoaId",
    },
    expiresIn: SETE_DIAS,
    updateAge: 60 * 60 * 24,
  },
  account: {
    modelName: "contaAcesso",
    fields: {
      accountId: "idContaProvedor",
      providerId: "provedor",
      userId: "pessoaId",
      accessToken: "tokenAcesso",
      refreshToken: "tokenRenovacao",
      idToken: "tokenIdentidade",
      accessTokenExpiresAt: "tokenAcessoExpiraEm",
      refreshTokenExpiresAt: "tokenRenovacaoExpiraEm",
      scope: "escopo",
      password: "senha",
      createdAt: "criadoEm",
      updatedAt: "atualizadoEm",
    },
    encryptOAuthTokens: true,
    accountLinking: {
      enabled: true,
      // Pessoas cadastradas pela equipe (ou migradas) não têm e-mail verificado; como não há cadastro público,
      // o vínculo com o Google (que verifica o e-mail) é seguro e é o que permite o critério 17.
      requireLocalEmailVerified: false,
      updateUserInfoOnLink: false,
    },
  },
  verification: {
    modelName: "verificacao",
    fields: {
      identifier: "identificador",
      value: "valor",
      expiresAt: "expiraEm",
      createdAt: "criadoEm",
      updatedAt: "atualizadoEm",
    },
  },

  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    resetPasswordTokenExpiresIn: 60 * 60,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      // Só quem já tem senha e está ativo recebe o link (convidados usam o convite; Google usa o Google).
      const pessoa = await banco.pessoa.findUnique({
        where: { id: user.id },
        select: { situacaoAcesso: true, excluidoEm: true, contas: { where: { provedor: "credential" }, select: { id: true } } },
      });
      if (!pessoa || pessoa.excluidoEm || pessoa.situacaoAcesso !== "ATIVA" || pessoa.contas.length === 0) return;
      await enviarEmail({
        para: user.email,
        assunto: "Redefinição de senha – Central de Chamados",
        texto:
          `Olá, ${user.name}.\n\nPara criar uma nova senha, acesse o link abaixo (válido por 1 hora, uso único):\n${url}\n\n` +
          "Se você não pediu a redefinição, ignore este e-mail.",
      });
    },
    onPasswordReset: async ({ user }) => {
      await banco.historicoAcesso.create({ data: { evento: "SENHA_REDEFINIDA", pessoaAlvoId: user.id, autorId: user.id } });
    },
  },

  socialProviders: googleConfigurado
    ? {
        google: {
          clientId: process.env.GOOGLE_CLIENT_ID!,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
          prompt: "select_account",
        },
      }
    : {},

  rateLimit: {
    enabled: true,
    storage: "database",
    modelName: "limiteTentativas",
    fields: { key: "chave", count: "contagem", lastRequest: "ultimaTentativa" },
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/request-password-reset": { window: 600, max: 3 },
    },
  },

  onAPIError: { errorURL: "/entrar" },

  advanced: {
    database: { generateId: "uuid" },
  },

  databaseHooks: {
    user: {
      create: {
        // Só o Google cria pessoas pelo Better Auth (cadastro por senha está desligado): começa em PRIMEIRO_ACESSO.
        before: async (pessoa) => ({
          data: { ...pessoa, situacaoAcesso: "PRIMEIRO_ACESSO", tipo: null, perfilAcessoId: null },
        }),
      },
    },
    session: {
      create: {
        before: async (sessao, contexto) => {
          const pessoa = await banco.pessoa.findUnique({
            where: { id: sessao.userId },
            select: { situacaoAcesso: true, tipo: true, excluidoEm: true },
          });
          if (!pessoa) return false;
          const decisao = decidirCriacaoSessao(
            { situacaoAcesso: pessoa.situacaoAcesso, tipo: pessoa.tipo, excluida: Boolean(pessoa.excluidoEm) },
            origemDaRequisicao(contexto?.path),
          );
          if (!decisao.permitir) return false;
          if (decisao.ativarPeloGoogle) {
            await banco.$transaction([
              banco.pessoa.update({
                where: { id: sessao.userId },
                data: { situacaoAcesso: "ATIVA", emailVerificado: true },
              }),
              banco.convite.updateMany({
                where: { pessoaId: sessao.userId, usadoEm: null, invalidadoEm: null },
                data: { invalidadoEm: new Date() },
              }),
              banco.historicoAcesso.create({
                data: {
                  evento: "ACESSO_ATIVADO_GOOGLE",
                  pessoaAlvoId: sessao.userId,
                  autorId: sessao.userId,
                  antes: { situacaoAcesso: pessoa.situacaoAcesso },
                  depois: { situacaoAcesso: "ATIVA" },
                },
              }),
            ]);
          }
          return { data: sessao };
        },
      },
    },
  },

  plugins: [nextCookies()], // deve ser o último
});

export const loginGoogleDisponivel = googleConfigurado;
