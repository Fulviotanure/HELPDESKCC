-- D-079: visões de fábrica da lista de tickets. Ficam Novos (sem agente, na fila atual), Cliente aguardando resposta,
-- Concluídos, Finalizados e Todos (todos os tickets do agente). Atribuídos a mim, Urgentes e Não assumidos ficam desativadas;
-- Agendamentos continua ativa (o menu lateral usa) e sai das pílulas da lista no código. Só mexe nas visões de fábrica.
-- Plano de reversão: o administrador restaura cada visão em Configurações › Visões, ou reativa as desativadas.
UPDATE "visao_chamados" SET "ativa" = false, "ordem" = 6 WHERE "chaveFabrica" = 'atribuidos';
UPDATE "visao_chamados" SET "ativa" = false WHERE "chaveFabrica" IN ('urgentes', 'nao-assumidos');

UPDATE "visao_chamados"
SET "filtros" = '{"condicoes":[{"campo":"equipe","valores":["@fila_atual"]},{"campo":"responsavel","valores":["@nenhum"]},{"campo":"status","valores":["NOVO","EM_ATENDIMENTO","AGUARDANDO_CLIENTE"]}]}'::jsonb,
    "ordem" = 1
WHERE "chaveFabrica" = 'novos';

UPDATE "visao_chamados" SET "nome" = 'Cliente aguardando resposta', "ordem" = 2 WHERE "chaveFabrica" = 'aguardando-agente';
UPDATE "visao_chamados" SET "ordem" = 3 WHERE "chaveFabrica" = 'concluidos';
UPDATE "visao_chamados" SET "ordem" = 4 WHERE "chaveFabrica" = 'finalizados';

UPDATE "visao_chamados"
SET "filtros" = '{"condicoes":[{"campo":"responsavel","valores":["@eu"]}]}'::jsonb,
    "ordem" = 5
WHERE "chaveFabrica" = 'todos';
