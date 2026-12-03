-- D-092: eventos do histórico de acesso para o Cliente admin (cadastrar e desvincular funcionário, editar a empresa).
-- Plano de reversão: valores de enum não se removem; basta não usá-los.
ALTER TYPE "EventoAcesso" ADD VALUE IF NOT EXISTS 'PESSOA_CADASTRADA_PELO_GESTOR';
ALTER TYPE "EventoAcesso" ADD VALUE IF NOT EXISTS 'PESSOA_DESVINCULADA_PELO_GESTOR';
ALTER TYPE "EventoAcesso" ADD VALUE IF NOT EXISTS 'EMPRESA_ALTERADA_PELO_GESTOR';
