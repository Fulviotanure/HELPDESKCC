-- D-077: Meus dados. A pessoa troca o próprio nome, e-mail e senha; no login com o Google, a foto do Google entra como foto de
-- perfil enquanto a pessoa não enviar uma (origem GOOGLE) e deixa de entrar se ela remover a foto (fotoGoogleRecusada).
-- Plano de reversão: ALTER TABLE "foto_pessoa" DROP COLUMN "origem"; ALTER TABLE "pessoa" DROP COLUMN "fotoGoogleRecusada";
-- o valor SENHA_ALTERADA do enum fica (o PostgreSQL não remove valor de enum sem recriar o tipo).
ALTER TYPE "EventoAcesso" ADD VALUE 'SENHA_ALTERADA';

ALTER TABLE "pessoa" ADD COLUMN "fotoGoogleRecusada" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "foto_pessoa" ADD COLUMN "origem" TEXT NOT NULL DEFAULT 'ENVIADA';
ALTER TABLE "foto_pessoa" ADD CONSTRAINT "foto_pessoa_origem_check" CHECK ("origem" IN ('ENVIADA', 'GOOGLE'));
