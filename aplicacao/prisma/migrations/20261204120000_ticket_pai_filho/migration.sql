-- D-112: ticket pai e filho (árvore de vários níveis) e marca de interação copiada de outro ticket.
-- Plano de reversão: DROP das duas colunas (sem perda de outros dados).
ALTER TABLE "chamado" ADD COLUMN "paiId" UUID;
ALTER TABLE "interacao" ADD COLUMN "copiadaDeChamadoId" UUID;

CREATE INDEX "chamado_paiId_idx" ON "chamado"("paiId");

ALTER TABLE "chamado" ADD CONSTRAINT "chamado_paiId_fkey" FOREIGN KEY ("paiId") REFERENCES "chamado"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "interacao" ADD CONSTRAINT "interacao_copiadaDeChamadoId_fkey" FOREIGN KEY ("copiadaDeChamadoId") REFERENCES "chamado"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- O próprio ticket não pode ser seu pai (o ciclo maior é conferido no servidor, sob trava).
ALTER TABLE "chamado" ADD CONSTRAINT "chamado_pai_diferente" CHECK ("paiId" IS NULL OR "paiId" <> "id");
