-- D-058 e D-060: vários solicitantes por chamado. A tabela guarda os solicitantes além do principal
-- (chamado."solicitanteId", que continua igual).
CREATE TABLE "chamado_solicitante" (
    "chamadoId" UUID NOT NULL,
    "pessoaId" UUID NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chamado_solicitante_pkey" PRIMARY KEY ("chamadoId","pessoaId")
);

CREATE INDEX "chamado_solicitante_pessoaId_idx" ON "chamado_solicitante"("pessoaId");

ALTER TABLE "chamado_solicitante" ADD CONSTRAINT "chamado_solicitante_chamadoId_fkey" FOREIGN KEY ("chamadoId") REFERENCES "chamado"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "chamado_solicitante" ADD CONSTRAINT "chamado_solicitante_pessoaId_fkey" FOREIGN KEY ("pessoaId") REFERENCES "pessoa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- O papel de observador deixa de existir (D-060): quem era observador e é cliente vinculado à empresa do chamado
-- passa a solicitante adicional, para continuar vendo e acompanhando. Agentes observadores e clientes sem vínculo com
-- a empresa do chamado não são convertidos (agente não pode ser solicitante de chamado de cliente, D-053); os
-- registros deles continuam em "chamado_observador", sem uso. O chamado interno não aparece no portal, então não
-- converte nada nele.
INSERT INTO "chamado_solicitante" ("chamadoId", "pessoaId", "criadoEm")
SELECT o."chamadoId", o."pessoaId", o."criadoEm"
FROM "chamado_observador" o
JOIN "chamado" c ON c."id" = o."chamadoId"
JOIN "pessoa" p ON p."id" = o."pessoaId"
WHERE c."interno" = false
  AND p."tipo" = 'CLIENTE'
  AND p."excluidoEm" IS NULL
  AND p."id" <> c."solicitanteId"
  AND c."organizacaoId" IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM "vinculo_organizacao" v
    WHERE v."pessoaId" = p."id" AND v."organizacaoId" = c."organizacaoId"
  )
ON CONFLICT DO NOTHING;
