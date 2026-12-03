-- D-087: o gestor de empresa pode ver o portal como solicitante comum. Coluna nova com padrão falso: ninguém muda de visão.
-- Plano de reversão: ALTER TABLE "pessoa" DROP COLUMN "portalComoSolicitante";
ALTER TABLE "pessoa" ADD COLUMN "portalComoSolicitante" BOOLEAN NOT NULL DEFAULT false;
