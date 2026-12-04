-- D-109: chamado só entra pelo sistema (portal ou atendimento), por e-mail ou pelo WhatsApp (API oficial, futura).
-- Telefone e API saem da lista de origens. Chamados que tinham essas origens passam a "Sistema" (INTERNO).
-- Nas interações a origem nunca foi TELEFONE nem API (só PORTAL, EMAIL, INTERNO ou vazio): a conversão abaixo falha
-- se encontrar alguma, em vez de alterar a linha do tempo, que é imutável.
UPDATE "chamado" SET "origem" = 'INTERNO' WHERE "origem" IN ('TELEFONE', 'API');

ALTER TYPE "OrigemChamado" RENAME TO "OrigemChamado_antigo";
CREATE TYPE "OrigemChamado" AS ENUM ('PORTAL', 'EMAIL', 'WHATSAPP', 'INTERNO');
ALTER TABLE "chamado" ALTER COLUMN "origem" TYPE "OrigemChamado" USING ("origem"::text::"OrigemChamado");
ALTER TABLE "interacao" ALTER COLUMN "origem" TYPE "OrigemChamado" USING ("origem"::text::"OrigemChamado");
DROP TYPE "OrigemChamado_antigo";
