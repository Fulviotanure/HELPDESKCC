-- D-050: urgência com só dois níveis. URGENTE e ALTA viram URGENTE; MEDIA e BAIXA viram NORMAL.
-- A ordem do enum (URGENTE antes de NORMAL) põe os urgentes no topo na ordenação crescente.
ALTER TYPE "UrgenciaChamado" RENAME TO "UrgenciaChamado_antiga";
CREATE TYPE "UrgenciaChamado" AS ENUM ('URGENTE', 'NORMAL');

ALTER TABLE "chamado" ALTER COLUMN "urgencia" DROP DEFAULT;
ALTER TABLE "chamado" ALTER COLUMN "urgencia" TYPE "UrgenciaChamado"
  USING (CASE WHEN "urgencia"::text IN ('URGENTE', 'ALTA') THEN 'URGENTE' ELSE 'NORMAL' END)::"UrgenciaChamado";
ALTER TABLE "chamado" ALTER COLUMN "urgencia" SET DEFAULT 'NORMAL';

DROP TYPE "UrgenciaChamado_antiga";

-- Visões salvas: a coluna "urgencia" sai da lista (a urgência aparece pela cor da linha) e os filtros por urgência
-- passam a usar os valores novos.
UPDATE "visao_chamados" SET "colunas" = array_remove("colunas", 'urgencia') WHERE 'urgencia' = ANY("colunas");
UPDATE "visao_chamados" SET "colunas" = ARRAY['numero', 'assunto', 'status', 'atualizadoEm'] WHERE cardinality("colunas") = 0;
UPDATE "visao_chamados" SET "ordenarPor" = 'atualizadoEm', "ordemDescendente" = true WHERE "ordenarPor" = 'urgencia';

UPDATE "visao_chamados" v SET "filtros" = jsonb_set(v."filtros"::jsonb, '{condicoes}', (
  SELECT coalesce(jsonb_agg(
    CASE WHEN c->>'campo' = 'urgencia' THEN jsonb_set(c, '{valores}', (
      SELECT coalesce(jsonb_agg(DISTINCT CASE WHEN x IN ('URGENTE', 'ALTA') THEN 'URGENTE' ELSE 'NORMAL' END), '[]'::jsonb)
      FROM jsonb_array_elements_text(c->'valores') AS x
    )) ELSE c END
    ORDER BY ord), '[]'::jsonb)
  FROM jsonb_array_elements(v."filtros"::jsonb->'condicoes') WITH ORDINALITY AS t(c, ord)
))
WHERE v."filtros"::jsonb->'condicoes' @> '[{"campo": "urgencia"}]';
