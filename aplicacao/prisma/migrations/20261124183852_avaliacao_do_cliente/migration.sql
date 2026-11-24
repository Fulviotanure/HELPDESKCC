-- AlterTable
ALTER TABLE "chamado" ADD COLUMN     "avaliacaoComentario" TEXT,
ADD COLUMN     "avaliacaoNota" INTEGER,
ADD COLUMN     "avaliadoEm" TIMESTAMP(3);

-- D-049: nota de 0 a 10; nota e data andam juntas.
ALTER TABLE "chamado" ADD CONSTRAINT "chamado_avaliacao_nota_faixa" CHECK ("avaliacaoNota" IS NULL OR ("avaliacaoNota" BETWEEN 0 AND 10));
ALTER TABLE "chamado" ADD CONSTRAINT "chamado_avaliacao_completa" CHECK (("avaliacaoNota" IS NULL) = ("avaliadoEm" IS NULL));
