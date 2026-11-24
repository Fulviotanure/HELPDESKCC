# Estado Atual

Atualizado em 19/11/2026. Lido no **início** de toda sessão e reescrito no **fim** (`automacao/sessao.ps1`).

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
- **Etapa 2 – Chamados e painel do atendente: construída e revisada** (19/11/2026), passos 1 a 9 da especificação
  `documentacao/modulos/02_chamados_e_painel.md`, um commit por passo:
  - Chamado, interações imutáveis (notas internas editáveis com versões), tags, observadores, serviços em árvore e
    campos adicionais; filas por perfil com seletor de fila atual; abrir, responder, nota, assumir, encaminhar,
    status e dados no servidor com concorrência otimista.
  - Lista de tickets por visões (filtro, colunas e ordem configurados pelo administrador; fábrica: Novos, Atribuídos
    a mim, Aguardando agente, Concluídos, Finalizados, Todos), busca, contadores no menu, tela do ticket, abertura pelo
    agente, ações em lote e exportação CSV.
  - Menu: Dashboard (vazio por enquanto), Tickets e Configurações (Empresas, subgrupo Pessoas com Agentes, Clientes,
    Equipes e Perfis de acesso, Aprovações...). Nas telas, "Empresa" no lugar de "Organização" (D-044).
  - Consulta de CNPJ na Receita (BrasilAPI) e empresa dos agentes (D-042): Conciliador cadastrado no banco local.
  - Revisão do **auditor** (D-043) e do **testador**: achados corrigidos. Testes: 63 unitários e 252 de integração.
  - Decisões da etapa: D-037 a D-044.
  - Banco local: mais 12 chamados de verificação (#43 a #54, tag "verificacao", assunto "[Teste]"), um por situação
    (novo, interno, encaminhado à fila e à pessoa, nota editada, aguardando cliente, cliente respondeu, resolvido,
    fechado, cancelado, CS com observador, financeiro). O administrador vê com "Todas as filas" no seletor.
- 19/11/2026: **agentes reais do Movidesk no banco local** (D-045), exceção controlada à D-006.
  `npm run migracao:agentes -- "<planilha.csv>" [--gravar]` lê a "Exportação de Pessoas", que fica **fora do
  projeto**, em `C:\Users\fulvi\Desktop\PROJETOS\dados-movidesk\`. Resultado: 26 agentes criados (18 sem acesso, que
  entram pelo Google, e 8 bloqueados, que eram inativos no Movidesk); 1 já existia e não foi alterado; 4 ficaram de
  fora (3 sem e-mail e 1 com e-mail de fora do domínio). Testes: 71 unitários e 254 de integração.
- 19/11/2026: **empresas e clientes reais no banco local; fictícios excluídos** (D-046).
  `npm run migracao:empresas -- "<planilha.csv>" [--limite 10] [--gravar]` importou as 10 primeiras empresas (6 ativas
  e 4 inativas, 4 com CS responsável casado; 1 CS ficou sem correspondente) e os 15 clientes delas (8 sem acesso e
  7 bloqueados). `npm run banco:excluir-ficticios -- --gravar` excluiu logicamente 6 agentes, 8 clientes, 4 empresas e
  2 departamentos `.exemplo`. **Único login ativo agora: o administrador inicial (Google).** Os outros agentes reais
  ficam ativos no primeiro login com o Google. As contas `@...exemplo` com `SENHA_DEMONSTRACAO` não entram mais.
  **Não rodar `banco:semente` neste banco:** ela reaproveitaria os fictícios excluídos. Os 54 chamados de teste
  continuam no banco, ligados a pessoas excluídas. Testes: 78 unitários e 258 de integração.

## Próximo passo

1. **Usuário:** gerar um novo *client secret* no Google Cloud (o atual foi exposto no chat em 18/11/2026), trocar em
   `aplicacao/.env` e reiniciar o servidor. Conferir se o projeto do Google Cloud é o definitivo da empresa.
2. **Usuário:** conferir a Etapa 2 no navegador e dizer o que entra no Dashboard.
3. **Usuário:** decidir o que fazer com os 54 chamados de teste ligados aos fictícios excluídos: deixar como estão ou
   recriar o banco local do zero (migrações + inicialização + importações; apaga tudo, inclusive o cadastro do
   Conciliador, que teria de ser refeito).
4. **Etapa 3 – Portal do cliente** (abertura, acompanhamento, resposta, aprovação, Cliente Gestor; seção 18 de
   `00_documentacao_central.md`): especificação aprovada em 23/11/2026 (`modulos/03_portal_do_cliente.md`, D-047).
   **Passos 1 a 5 feitos** (regra única de posse, gestor responde, leitura por número; abertura pelo cliente,
   aprovar/recusar solução, lista e Início no servidor; layout do portal e tela do chamado; 78 unitários e 291 de
   integração; `next build` ok). Passos 4 e 5: abertura pelo portal, lista e Início. Visão de cliente (D-048): item "Portal do cliente" no menu do administrador; chamados de teste #55 a #58 (tag
   `teste-portal`) abertos como Conciliador (296 testes de integração). Avaliação ao aprovar (D-049): nota 0–10
   obrigatória, comentário obrigatório até 6, visível à equipe no chamado (298 testes de integração). Chamado de teste #59 (Resolvido) para testar a avaliação. Reformulação da interface e urgência Normal/Urgente especificadas e planejadas (D-050, D-051, `modulos/04_reformulacao_da_interface.md`, fases A a F), aguardando as respostas da seção 7. Próximo: **usuário confere o portal** pelo
   menu; depois **passo 6** (teste 9, revisão do auditor e do testador).

## Pendências conhecidas

- **Usuário:** no `aplicacao/.env`, trocar `SMTP_HOST="localhost"` por `SMTP_HOST="127.0.0.1"` (com "localhost" o
  envio às vezes tenta o IPv6 e falha: testes de convite intermitentes em 19/11/2026).

- Produção: cadastrar o Conciliador (consulta de CNPJ) e marcá-lo como empresa dos agentes.
- Ações em lote ainda não conferem a versão de cada ticket (auditoria B4): duas pessoas podem alterar o mesmo ticket
  entre a lista e o envio do lote.
- Implantação (Etapa 6): tirar UPDATE/DELETE do usuário da aplicação em `interacao` e `interacao_versao` (os gatilhos
  protegem, mas o dono das tabelas pode desligá-los); configurar `advanced.ipAddress` (proxy confiável) no limite de tentativas e considerar
  limite por e-mail; tirar UPDATE/DELETE/TRUNCATE do usuário da aplicação em `historico_acesso`; plano de reversão
  das migrações.
- Sem tela para restaurar organização excluída (aprovar cliente com CNPJ de empresa excluída só dá mensagem).
- Inicialização recria o administrador inicial se o e-mail dele for trocado e `banco:inicializar` rodar de novo.
- Busca monta lista de ids sem limite (rever com volume real); equipes adicionam membro sem conferir D-033.
- Sem teste ponta a ponta das páginas; `SENHA_REDEFINIDA` sem teste automático.
- Superior e fuso horário da pessoa sem tela.
- Logo em SVG e símbolo isolado (favicon ainda é o padrão do Next) — pedir ao marketing.
- Q-03 (e-mail) e demais questões da seção 17 ainda abertas.
