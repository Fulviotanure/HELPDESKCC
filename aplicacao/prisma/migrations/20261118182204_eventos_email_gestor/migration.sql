-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "EventoAcesso" ADD VALUE 'EMAIL_LOGIN_ALTERADO';
ALTER TYPE "EventoAcesso" ADD VALUE 'GESTOR_ALTERADO';
