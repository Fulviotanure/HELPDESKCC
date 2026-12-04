-- D-117: um ticket nunca é cancelado nem apagado; é encerrado (Fechado) e fica arquivado.
-- Os que estavam Cancelados passam a Fechados, com a data em que foram cancelados como data de fechamento.
-- A linha do tempo (imutável) continua registrando o cancelamento antigo.
UPDATE "chamado"
SET "status" = 'FECHADO', "fechadoEm" = COALESCE("fechadoEm", "canceladoEm", "atualizadoEm")
WHERE "status" = 'CANCELADO';

ALTER TABLE "chamado" DROP COLUMN "canceladoEm";

ALTER TYPE "StatusChamado" RENAME TO "StatusChamado_old";
CREATE TYPE "StatusChamado" AS ENUM ('NOVO', 'EM_ATENDIMENTO', 'AGUARDANDO_CLIENTE', 'RESOLVIDO', 'FECHADO');
ALTER TABLE "chamado" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "chamado" ALTER COLUMN "status" TYPE "StatusChamado" USING ("status"::text::"StatusChamado");
ALTER TABLE "chamado" ALTER COLUMN "status" SET DEFAULT 'NOVO';
DROP TYPE "StatusChamado_old";
