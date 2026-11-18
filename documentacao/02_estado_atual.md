# Estado Atual

Atualizado em 18/11/2026. Lido no **início** de toda sessão e reescrito no **fim** (`automacao/sessao.ps1`).

## Onde estamos

- **Etapa 0 – Fundação concluída** (18/11/2026):
  - `aplicacao/`: Next.js 16.4.6 + TypeScript + Tailwind 4 com o tema da identidade visual (claro/escuro), Prisma
    7.10.1 com migração inicial (`pg_trgm`, `unaccent`), `GET /api/saude` (200 com banco, 503 sem banco — testado),
    módulo `chamados/numero.ts` (D-017) com 5 testes.
  - `infraestrutura/local/`: PostgreSQL 16, Redis 7.4 e Mailpit em Docker, rodando.
  - Verificado: `typecheck`, `lint`, `test` e `build` de produção sem erros.
  - Git na raiz (branch `main`, sem remoto), primeiro commit feito em 18/11/2026. `.env`, `node_modules` e código
    gerado ficam fora (conferido).
- Decisões da etapa: D-020 (versões) e D-021 (login → Etapa 1, armazenamento S3 → Etapa 4).
- Skills oficiais do Prisma `prisma-cli` e `prisma-client-api` em `.claude/skills/` (D-022).
- Identidade visual (D-019) e numeração (D-017) definidas. Docker Desktop reinstalado (WSL 2).

## Próximo passo

1. **Etapa 1 – Cadastros e acesso** (documentação central, seções 3, 4 e 18): criar a especificação
   `documentacao/modulos/01_cadastros_e_acesso.md`, depois modelos Prisma de organizações, departamentos, domínios,
   pessoas, equipes e perfis; dados fictícios (semente); login; telas de cadastro com busca; testes de permissão.
   Antes, decidir a biblioteca de autenticação (Auth.js ou alternativa) e registrar.

## Pendências conhecidas

- Logo em SVG e símbolo isolado (favicon ainda é o padrão do Next) — pedir ao marketing.
- `npm audit`: 0 vulnerabilidades nas dependências de produção; avisos restantes só em ferramentas de
  desenvolvimento (ESLint 9 marcado como obsoleto pelo próprio npm).
- Q-03 (e-mail) e demais questões da seção 17 ainda abertas.
- Terminal do VS Code precisa ser reiniciado para enxergar o comando `docker` (instalação por usuário).
