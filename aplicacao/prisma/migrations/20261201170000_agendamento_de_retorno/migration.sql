-- D-054, D-070: retorno agendado ao cliente. A coluna guarda o instante (UTC); a tela mostra e recebe no horário de Brasília.
ALTER TABLE "chamado" ADD COLUMN "agendadoPara" TIMESTAMP(3);

CREATE INDEX "chamado_responsavelId_agendadoPara_idx" ON "chamado"("responsavelId", "agendadoPara");

-- Visão de fábrica Agendamentos (D-070): os meus tickets abertos com retorno marcado, do mais próximo ao mais distante
-- (os atrasados vêm primeiro). A inicialização cria a mesma visão em banco novo; aqui ela entra nos bancos que já existem.
INSERT INTO "visao_chamados" ("nome", "filtros", "colunas", "ordenarPor", "ordemDescendente", "ordem", "ativa", "chaveFabrica", "atualizadoEm")
VALUES (
  'Agendamentos',
  '{"condicoes":[{"campo":"responsavel","valores":["@eu"]},{"campo":"agendado","valor":true},{"campo":"status","valores":["NOVO","EM_ATENDIMENTO","AGUARDANDO_CLIENTE"]}]}'::jsonb,
  ARRAY['numero','assunto','status','responsavel','agendadoPara']::text[],
  'agendadoPara',
  false,
  9,
  true,
  'agendamentos',
  CURRENT_TIMESTAMP
)
ON CONFLICT DO NOTHING;
