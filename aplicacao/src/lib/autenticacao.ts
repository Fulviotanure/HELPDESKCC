import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { banco } from "@/lib/banco";
import { enviarEmail } from "@/lib/email";
import { nomeVindoDoGoogle } from "@/modulos/acesso/dados-google";
import { antesDeCriarSessao, origemDoCaminho } from "@/modulos/acesso/ganchos";

/**
 * Better Auth – só o núcleo + Google (D-023, D-027). Nenhum plugin de organização, magic link, OTP, SSO etc.
 * Regras de quem entra ficam nos ganchos do banco (databaseHooks), que rodam em toda criação de sessão.
 * Especificação: documentacao/modulos/01_cadastros_e_acesso.md, seção 3.5.
 */

const SETE_DIAS = 60 * 60 * 24 * 7;

/** URL pública da aplicação. Em produção é obrigatória (links de convite e de redefinição dependem dela). */
export function urlBase(): string {
  const url = process.env.BETTER_AUTH_URL;
  if (url) return url.replace(/\/$/, "");
  if (process.env.NODE_ENV === "production") throw new Error("BETTER_AUTH_URL não definida.");
  return "http://localhost:3000";
}

const googleConfigurado = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export const autenticacao = betterAuth({
  appName: "Central de Chamados – Conciliador Contábil",
  baseURL: urlBase(),
  secret: process.env.BETTER_AUTH_SECRET,
  database: prismaAdapter(banco, { provider: "postgresql" }),
  telemetry: { enabled: false },

  // Cadastro público, exclusão e vínculo manual de contas não existem neste sistema. Nome, e-mail e senha da própria pessoa
  // mudam só por Meus dados (modulos/acesso/meus-dados.ts, D-077), que confere as regras e grava o histórico.
  disabledPaths: [
    "/sign-up/email",
    "/update-user",
    "/change-email",
    "/change-password",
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
      // Sem aguardar o envio: o tempo de resposta não pode revelar se o e-mail existe.
      void enviarEmail({
        para: user.email,
        assunto: "Redefinição de senha – Central de Chamados",
        texto:
          `Olá, ${user.name}.\n\nPara criar uma nova senha, acesse o link abaixo (válido por 1 hora, uso único):\n${url}\n\n` +
          "Se você não pediu a redefinição, ignore este e-mail.",
      }).catch((erro) => console.error("Falha ao enviar e-mail de redefinição", erro));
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
        // Só o Google cria pessoas pelo Better Auth (cadastro por senha está desligado): começa em PRIMEIRO_ACESSO, com o
        // nome do Google em iniciais maiúsculas (D-077).
        before: async (pessoa) => ({
          data: { ...pessoa, name: nomeVindoDoGoogle(pessoa.name), situacaoAcesso: "PRIMEIRO_ACESSO", tipo: null, perfilAcessoId: null },
        }),
      },
    },
    session: {
      create: {
        // Bloqueada/excluída não entra; SEM_ACESSO/CONVIDADA só pelo Google (src/modulos/acesso/ganchos.ts).
        before: async (sessao, contexto) => {
          if (await antesDeCriarSessao(sessao.userId, contexto?.path)) return { data: sessao };
          // No login por senha, a recusa responde igual a senha errada: não revela que a conta existe (critério 3).
          if (origemDoCaminho(contexto?.path) === "senha") {
            throw new APIError("UNAUTHORIZED", { code: "INVALID_EMAIL_OR_PASSWORD", message: "Invalid email or password" });
          }
          return false;
        },
      },
    },
  },

  plugins: [nextCookies()], // deve ser o último
});

export const loginGoogleDisponivel = googleConfigurado;
