-- Auditoria da fase 3 (B1): a conversão dos observadores (migração 20261201120000) não olhou a situação de acesso, e a
-- regra de quem pode ser solicitante (solicitantes.ts) recusa quem está bloqueado, recusado, aguardando aprovação ou
-- no primeiro acesso. Tira dos solicitantes adicionais quem está nessas situações; sem isso, ao ser desbloqueada ou
-- aprovada a pessoa passaria a ver chamados que nunca foi escolhida para ver. Os registros de observador continuam em
-- "chamado_observador", sem uso. Plano de reversão: não há o que reverter (a linha apagada não dava acesso).
DELETE FROM "chamado_solicitante" cs
USING "pessoa" p
WHERE p."id" = cs."pessoaId"
  AND p."situacaoAcesso" IN ('BLOQUEADA', 'RECUSADA', 'AGUARDANDO_APROVACAO', 'PRIMEIRO_ACESSO');
