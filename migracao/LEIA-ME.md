# migracao/

Importação dos dados do Movidesk (D-006). **Só é executada antes da virada.** Plano na documentação central,
seção 16.

- Usa a API pública do Movidesk com token guardado só no `.env` (nunca no código ou na documentação).
- Idempotente, em lotes, com log e reprocessamento.
- Ordem: empresas → pessoas → serviços → chamados → ações → anexos.
- Nenhum dado exportado do Movidesk fica nesta pasta: saídas vão para um diretório fora do projeto.
