-- D-075: o sistema não tem departamento. O fluxo é empresa, pessoa, chamado.
-- Não apaga nenhuma linha nem coluna: o tipo DEPARTAMENTO e a coluna organizacaoPaiId ficam como legado, sem uso no código.

-- 1) Departamento que ainda esteja ativo sai de circulação pela exclusão lógica de sempre (a linha e os vínculos ficam).
--    Em ambiente real não deve haver nenhum; em banco de teste e de desenvolvimento podem sobrar linhas de testes antigos.
UPDATE organizacao SET "excluidoEm" = now() WHERE tipo = 'DEPARTAMENTO' AND "excluidoEm" IS NULL;

-- 2) O banco passa a recusar departamento ativo (só linhas antigas, já excluídas, podem existir).
ALTER TABLE organizacao
  ADD CONSTRAINT organizacao_sem_departamento_ativo CHECK (tipo <> 'DEPARTAMENTO' OR "excluidoEm" IS NOT NULL);

-- 3) As permissões de departamento saem dos perfis (o catálogo não as tem mais).
DELETE FROM permissao_perfil WHERE chave LIKE 'departamentos.%';

-- Reversão: ALTER TABLE organizacao DROP CONSTRAINT organizacao_sem_departamento_ativo;
-- (os departamentos excluídos por esta migração voltam com UPDATE organizacao SET "excluidoEm" = NULL nas linhas que tinham
-- sido excluídas só por ela, e as permissões departamentos.ver, .cadastrar e .excluir voltam pela tela de perfis).
