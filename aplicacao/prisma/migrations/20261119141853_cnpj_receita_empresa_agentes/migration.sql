-- AlterTable
ALTER TABLE "organizacao" ADD COLUMN     "cnaePrincipal" TEXT,
ADD COLUMN     "cnpjConsultadoEm" TIMESTAMP(3),
ADD COLUMN     "dataAbertura" DATE,
ADD COLUMN     "empresaDosAgentes" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "naturezaJuridica" TEXT,
ADD COLUMN     "porte" TEXT,
ADD COLUMN     "situacaoCadastral" TEXT;

-- Escrito à mão: só uma empresa pode ser a dos agentes; ela é uma EMPRESA (não departamento).
CREATE UNIQUE INDEX "organizacao_uma_empresa_dos_agentes" ON "organizacao" ("empresaDosAgentes") WHERE "empresaDosAgentes";
ALTER TABLE "organizacao" ADD CONSTRAINT "organizacao_empresa_dos_agentes_tipo" CHECK (NOT "empresaDosAgentes" OR "tipo" = 'EMPRESA');
