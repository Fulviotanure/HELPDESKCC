-- D-124: imagens dentro da conversa (caixa de resposta do agente), numa tabela à parte até o armazenamento de arquivos
-- da Etapa 4 (D-021). O banco confere tipo (JPEG, PNG ou WebP), tamanho (até 5 MB) e lados (até 2400 px); o servidor
-- confere de novo pelos bytes antes de gravar. Plano de reversão: DROP TABLE "imagem_mensagem" (as mensagens que
-- apontam para imagens passam a mostrá-las quebradas; o texto continua).
CREATE TABLE "imagem_mensagem" (
    "id" UUID NOT NULL,
    "chamadoId" UUID NOT NULL,
    "enviadaPorId" UUID NOT NULL,
    "tipo" TEXT NOT NULL,
    "dados" BYTEA NOT NULL,
    "largura" INTEGER NOT NULL,
    "altura" INTEGER NOT NULL,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "imagem_mensagem_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "imagem_mensagem_tipo_check" CHECK ("tipo" IN ('image/jpeg', 'image/png', 'image/webp')),
    CONSTRAINT "imagem_mensagem_tamanho_check" CHECK (octet_length("dados") > 0 AND octet_length("dados") <= 5242880),
    CONSTRAINT "imagem_mensagem_lados_check" CHECK ("largura" BETWEEN 1 AND 2400 AND "altura" BETWEEN 1 AND 2400)
);

CREATE INDEX "imagem_mensagem_chamadoId_idx" ON "imagem_mensagem"("chamadoId");

ALTER TABLE "imagem_mensagem" ADD CONSTRAINT "imagem_mensagem_chamadoId_fkey" FOREIGN KEY ("chamadoId") REFERENCES "chamado"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "imagem_mensagem" ADD CONSTRAINT "imagem_mensagem_enviadaPorId_fkey" FOREIGN KEY ("enviadaPorId") REFERENCES "pessoa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
