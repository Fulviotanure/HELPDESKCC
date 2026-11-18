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
  - Decisões da etapa: D-023 a D-034.
- Servidor local: `npm run dev` em `aplicacao/` → <http://localhost:3000>. Contas fictícias
  `admin@`, `supervisor@`, `n2@`, `cs@`, `financeiro@`, `n1@conciliadorcontabil.exemplo` e clientes `@alfa.exemplo`
  etc.; senha em `SENHA_DEMONSTRACAO` no `.env`. E-mails no Mailpit: <http://localhost:8025>.

## Próximo passo

1. **Usuário decide** (perguntado em 18/11/2026, sem resposta ainda):
   - Agente cadastrado/convidado com e-mail de fora do domínio: exigir @conciliadorcontabil.com.br para tipo AGENTE
     (recomendado) ou exigir `pessoas.aprovar_agente` para criar agente. Hoje um N2 pode cadastrar um Gmail como
     agente e convidá-lo com senha (pelo Google ele já é barrado: D-034).
   - Cliente com CNPJ existente no primeiro acesso: entrar na hora só se o domínio do e-mail for da empresa
     (recomendado) e, nos outros casos, aguardar aprovação. Hoje entra na hora como cliente comum (D-027).
2. **Usuário:** criar as credenciais OAuth do Google e colar em `aplicacao/.env` (especificação, seção 9); depois
   testar o login Google de ponta a ponta (ainda não testado com o Google real).
3. Depois disso: Etapa 2 – Chamados e painel do atendente (escrever a especificação antes).

## Pendências conhecidas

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
