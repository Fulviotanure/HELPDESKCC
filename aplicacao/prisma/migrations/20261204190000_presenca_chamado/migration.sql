-- D-132: quem está com o ticket aberto agora (olho da conversa) e quando começou a ver (evento "visualizou" no histórico).
-- Dado de passagem, sem valor histórico próprio (o histórico fica nas interações). Plano de reversão: DROP TABLE "presenca_chamado".
-- CreateTable
CREATE TABLE "presenca_chamado" (
    "chamadoId" UUID NOT NULL,
    "pessoaId" UUID NOT NULL,
    "inicioEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "vistoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "presenca_chamado_pkey" PRIMARY KEY ("chamadoId","pessoaId")
);

-- CreateIndex
CREATE INDEX "presenca_chamado_chamadoId_vistoEm_idx" ON "presenca_chamado"("chamadoId", "vistoEm");

-- AddForeignKey
ALTER TABLE "presenca_chamado" ADD CONSTRAINT "presenca_chamado_chamadoId_fkey" FOREIGN KEY ("chamadoId") REFERENCES "chamado"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "presenca_chamado" ADD CONSTRAINT "presenca_chamado_pessoaId_fkey" FOREIGN KEY ("pessoaId") REFERENCES "pessoa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

