# Estado Atual

Atualizado em 18/11/2026. Lido no **início** de toda sessão e reescrito no **fim** (`automacao/sessao.ps1`).

## Onde estamos

- **Etapa 0 – Fundação concluída** (18/11/2026).
- **Etapa 1 – Cadastros e acesso: construída e revisada** (18/11/2026), passos 1 a 8 da especificação
  `documentacao/modulos/01_cadastros_e_acesso.md`, um commit por passo:
  - Esquema completo (organizações, pessoas, equipes, perfis, convite, histórico imutável, tabelas do Better Auth),
    inicialização com o administrador inicial e semente fictícia (`npm run banco:semente`).
  - Login com senha (convite) e Google (Better Auth, só núcleo); primeiro acesso de agente e cliente; fila de
    aprovações; telas de organizações, pessoas, equipes, perfis (matriz), regras de associação e classificações.
  - Revisão do **auditor** e do **testador**: achados corrigidos (D-034). Testes: 38 unitários e 91 de integração
    passando; os 18 critérios de aceite têm teste automatizado.
  - Decisões da etapa: D-023 a D-036.
- Servidor local: `npm run dev` em `aplicacao/` → <http://localhost:3000>. Contas fictícias
  `admin@`, `supervisor@`, `n2@`, `cs@`, `financeiro@`, `n1@conciliadorcontabil.exemplo` e clientes `@alfa.exemplo`
  etc.; senha em `SENHA_DEMONSTRACAO` no `.env`. E-mails no Mailpit: <http://localhost:8025>.

- 19/11/2026: **login Google testado de ponta a ponta** com o Google real (administrador inicial cai em
  `/atendimento`). Decididas as duas pendências da etapa: agente só com e-mail @conciliadorcontabil.com.br no
  cadastro, troca de e-mail e convite (D-035, com teste); cliente com CNPJ existente continua entrando na hora (D-036).
  Testes: 38 unitários e 95 de integração passando.

## Próximo passo

1. **Usuário:** gerar um novo *client secret* no Google Cloud (o atual foi exposto no chat em 18/11/2026), trocar em
   `aplicacao/.env` e reiniciar o servidor. Conferir se o projeto do Google Cloud é o definitivo da empresa.
2. Etapa 2 – Chamados e painel do atendente: especificação **aprovada em 19/11/2026**
   (`documentacao/modulos/02_chamados_e_painel.md`, D-037 a D-041). **Construídos os passos 1 a 4** (seção 9):
   esquema e migração, regras do chamado no servidor com 40 chamados fictícios na semente, menu lateral novo
   (Dashboard, Tickets e Configurações expansíveis, seletor de fila), filas na tela do perfil, telas de serviços e campos
   adicionais. Testes: 50 unitários e 126 de integração. **Próximo:** passo 5 (visões: filtros, colunas e ordem).

## Pendências conhecidas

- **Usuário:** no `aplicacao/.env`, trocar `SMTP_HOST="localhost"` por `SMTP_HOST="127.0.0.1"` (com "localhost" o
  envio às vezes tenta o IPv6 e falha: testes de convite intermitentes em 19/11/2026).

- Implantação (Etapa 6): configurar `advanced.ipAddress` (proxy confiável) no limite de tentativas e considerar
  limite por e-mail; tirar UPDATE/DELETE/TRUNCATE do usuário da aplicação em `historico_acesso`; plano de reversão
  das migrações.
- Sem tela para restaurar organização excluída (aprovar cliente com CNPJ de empresa excluída só dá mensagem).
- Inicialização recria o administrador inicial se o e-mail dele for trocado e `banco:inicializar` rodar de novo.
- Busca monta lista de ids sem limite (rever com volume real); equipes adicionam membro sem conferir D-033.
- Sem teste ponta a ponta das páginas; `SENHA_REDEFINIDA` sem teste automático.
- Superior e fuso horário da pessoa sem tela.
- Logo em SVG e símbolo isolado (favicon ainda é o padrão do Next) — pedir ao marketing.
- Q-03 (e-mail) e demais questões da seção 17 ainda abertas.
