-- D-069: foto de perfil do agente, numa tabela à parte (uma por pessoa). O banco confere o tamanho (até 300 KB) e o
-- tipo (JPEG, PNG ou WebP); o servidor confere de novo os bytes da imagem antes de gravar. Plano de reversão:
-- DROP TABLE "foto_pessoa" (só se perde a foto, que a pessoa envia de novo).
CREATE TABLE "foto_pessoa" (
    "pessoaId" UUID NOT NULL,
    "tipo" TEXT NOT NULL,
    "dados" BYTEA NOT NULL,
    "atualizadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "foto_pessoa_pkey" PRIMARY KEY ("pessoaId"),
    CONSTRAINT "foto_pessoa_tipo_check" CHECK ("tipo" IN ('image/jpeg', 'image/png', 'image/webp')),
    CONSTRAINT "foto_pessoa_tamanho_check" CHECK (octet_length("dados") > 0 AND octet_length("dados") <= 307200)
);

ALTER TABLE "foto_pessoa" ADD CONSTRAINT "foto_pessoa_pessoaId_fkey" FOREIGN KEY ("pessoaId") REFERENCES "pessoa"("id") ON DELETE CASCADE ON UPDATE CASCADE;
