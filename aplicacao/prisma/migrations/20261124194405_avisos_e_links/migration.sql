-- CreateTable
CREATE TABLE "aviso" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "titulo" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "validoAte" DATE,
    "criadoPorId" UUID NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "aviso_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "link_util" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "nome" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "descricao" TEXT,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "criadoPorId" UUID NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "link_util_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "aviso_validoAte_idx" ON "aviso"("validoAte");

-- AddForeignKey
ALTER TABLE "aviso" ADD CONSTRAINT "aviso_criadoPorId_fkey" FOREIGN KEY ("criadoPorId") REFERENCES "pessoa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "link_util" ADD CONSTRAINT "link_util_criadoPorId_fkey" FOREIGN KEY ("criadoPorId") REFERENCES "pessoa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
