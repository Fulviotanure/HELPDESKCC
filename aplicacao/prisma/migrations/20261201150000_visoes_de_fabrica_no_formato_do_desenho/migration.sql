-- D-068: as visões de fábrica passam para as colunas do desenho (Nº, Assunto com a empresa e o solicitante embaixo,
-- Status, Agente e a data própria de cada visão). Só muda a visão que ainda está com as colunas de fábrica antigas: a
-- que o administrador já personalizou fica como está (e "Restaurar padrão" traz as novas).
UPDATE "visao_chamados" SET "colunas" = ARRAY['numero','assunto','status','responsavel','criadoEm']::text[]
WHERE "chaveFabrica" = 'novos' AND "colunas" = ARRAY['numero','assunto','organizacao','solicitante','servico','responsavel','criadoEm']::text[];

UPDATE "visao_chamados" SET "colunas" = ARRAY['numero','assunto','status','responsavel','atualizadoEm']::text[]
WHERE "chaveFabrica" = 'atribuidos' AND "colunas" = ARRAY['numero','assunto','organizacao','status','atualizadoEm']::text[];

UPDATE "visao_chamados" SET "colunas" = ARRAY['numero','assunto','status','responsavel','aguardandoAgenteDesde']::text[]
WHERE "chaveFabrica" = 'aguardando-agente' AND "colunas" = ARRAY['numero','assunto','organizacao','aguardandoAgenteDesde']::text[];

UPDATE "visao_chamados" SET "colunas" = ARRAY['numero','assunto','status','responsavel','resolvidoEm']::text[]
WHERE "chaveFabrica" = 'concluidos' AND "colunas" = ARRAY['numero','assunto','organizacao','resolvidoEm']::text[];

UPDATE "visao_chamados" SET "colunas" = ARRAY['numero','assunto','status','responsavel','fechadoEm']::text[]
WHERE "chaveFabrica" = 'finalizados' AND "colunas" = ARRAY['numero','assunto','organizacao','fechadoEm']::text[];

UPDATE "visao_chamados" SET "colunas" = ARRAY['numero','assunto','status','responsavel','atualizadoEm']::text[]
WHERE "chaveFabrica" IN ('todos', 'urgentes')
  AND "colunas" = ARRAY['numero','assunto','organizacao','status','responsavel','atualizadoEm']::text[];

UPDATE "visao_chamados" SET "colunas" = ARRAY['numero','assunto','status','responsavel','criadoEm']::text[]
WHERE "chaveFabrica" = 'nao-assumidos' AND "colunas" = ARRAY['numero','assunto','organizacao','solicitante','servico','criadoEm']::text[];
