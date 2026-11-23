# migracao/

Importação dos dados do Movidesk (D-006). **Só é executada antes da virada.** Plano na documentação central,
seção 16.

- Usa a API pública do Movidesk com token guardado só no `.env` (nunca no código ou na documentação).
- Idempotente, em lotes, com log e reprocessamento.
- Ordem: empresas → pessoas → serviços → chamados → ações → anexos.
- Nenhum dado exportado do Movidesk fica nesta pasta: saídas vão para um diretório fora do projeto.

**Antecipado (D-045):** agentes reais no banco local a partir da planilha "Exportação de Pessoas" do Movidesk.
A planilha fica em `..\dados-movidesk\` (fora do projeto e do Git). Em `aplicacao/`:
`npm run migracao:agentes -- "<caminho da planilha>"` simula; acrescente `--gravar` para importar. Depois,
`npm run migracao:empresas -- "<caminho da planilha>" [--limite 10]` traz as primeiras empresas e seus clientes (D-046). O código fica em
`aplicacao/src/modulos/migracao/` e serve de base para o importador definitivo.
