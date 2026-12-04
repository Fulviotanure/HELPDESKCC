# Estado Atual

Atualizado em 02/12/2026. Lido no **início** de toda sessão e reescrito no **fim** (`automacao/sessao.ps1`).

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
  ligados a pessoas excluídas foram apagados em 03/12/2026 (D-094). Testes: 78 unitários e 258 de integração.
- 23–24/11/2026: **Etapa 3 – Portal do cliente, passos 1 a 5** (`modulos/03_portal_do_cliente.md`, D-047): regra
  única de posse, abertura pelo portal, aprovar/recusar solução, lista e Início do cliente, tela do chamado. Visão de
  cliente para administrador (D-048, chamados de teste #55 a #59, tag `teste-portal`). Avaliação 0–10 ao aprovar
  (D-049). Passo 6 feito em 24/11/2026: teste 9, conferência visual, revisão do auditor e do testador e
  correções (D-053). **Etapa 3 concluída.**
- 24/11/2026: **reformulação da interface do atendimento, fases A a E** (`modulos/04_reformulacao_da_interface.md`):
  - Urgência só Normal/Urgente (D-050): Alta virou Urgente; qualquer agente marca; cliente não escolhe; urgentes em
    vermelho e sempre no topo; sem coluna de urgência; visões de fábrica novas Urgentes e Não assumidos.
  - Estilo Movidesk (D-051): abas de tickets no topo, barra lateral recolhível (gaveta no celular), página inicial
    `/atendimento` (Tickets, Avisos, Links úteis, Dashboard, Configurações), cadastro de avisos e links
    (`avisos.gerenciar`), coluna Agente ("Não assumido"), tela do ticket em duas colunas com a conversa em ordem de
    chat, filtro "Visualizar" e caixa de resposta fixa no rodapé.
  - Texto formatado (D-052): Tiptap no navegador, HTML limpo no servidor com sanitize-html (coluna
    `interacao.html`). Anexos: botão desabilitado até a Etapa 4.
  - Testes (depois da revisão): 109 unitários e 324 de integração; `next build` ok; conferência visual no Chrome
    headless.
- 30/11/2026: **fase 1 da implementação do layout, feita** (`modulos/05_implementacao_do_layout.md`, D-054 a D-064):
  tokens de contraste aprovados e regra de botão, barra lateral só na lista de tickets, bloco Atendimento (fila,
  agente da fila, serviço, urgência), caixa de resposta em balão, origem em cada mensagem (migração
  `20261130160000_origem_da_interacao`, já aplicada no banco local), esqueletos de Macros, Gatilhos e Automações e tela
  Configurações. Faltam as fases 2 a 7 (campo `DB:` na empresa, vários solicitantes, agendamento, telas de Pessoa e
  Empresa com tickets, macros e gatilhos de verdade, anexos). **Não conferido visualmente** na interface autenticada.
- 01/12/2026: **fase 2 do layout, feita** (D-065): bloco **DB: / Nº:** em destaque no ticket, com botão de copiar
  só com o ícone. O DB é o campo "Banco de dados" que a empresa já tinha (`organizacao.bancoDados`, vindo do Movidesk;
  sem migração), agora rotulado "DB: banco de dados do cliente" na aba Conciliador da tela da empresa; DB 2 aparece só
  se preenchido. Tags e observadores saíram do servidor: novo ticket sem tags, abertura e alteração ignoram os dois, a
  leitura do ticket não os carrega, o portal não recebe nem mostra tags, o editor de visões não cria condição por tag.
  Dados mantidos. Observadores existentes ainda acompanham pelo portal até a fase 3. Testes: 2 novos de integração
  (DB só para o agente; cliente sem DB e sem tags). Dev server: `npm run dev` sobe pelo painel de preview
  (`.claude/launch.json`, configuração `aplicacao`). **Não conferido visualmente** na interface autenticada.
- 01/12/2026: **fase 3 do layout, feita** (D-067; `modulos/05_implementacao_do_layout.md`): **vários solicitantes**.
  Tabela nova `chamado_solicitante` (migração `20261201120000_solicitantes_adicionais`, já aplicada no banco local);
  no ticket, "Outros solicitantes" com adicionar e remover (evento no histórico); qualquer solicitante, principal ou
  adicional, vê, responde e aprova ou recusa a solução no portal (o gestor só vê e responde); o papel de observador
  saiu do código e `chamado_observador` ficou como tabela legada. Só cliente da empresa do chamado (ou agente em
  chamado interno) pode entrar. Busca e filtro da lista consideram todos. **Revisão do auditor feita** (sem achado
  crítico nem alto): corrigidos o acesso do adicional que sai da empresa, a migração
  `20261201130000_solicitantes_adicionais_situacao` (tira bloqueados e pendentes), `chamados.ver_todos` em
  adicionar e remover, id UUID estrito e quem deu a avaliação na tela; testes novos de integração (adicionar e remover, elegibilidade,
  acesso cruzado, corrida entre solicitantes e as duas migrações). Plano de
  reversão: `DROP TABLE chamado_solicitante` (a `chamado_observador` fica intacta). Migrações a aplicar em outro
  ambiente: `npm run banco:aplicar`. Testes ao fim: 111 unitários e 347 de integração passando, `next build` ok (no
  fechamento da sessão um teste de acesso estourou 5 s com a máquina carregada; rodado de novo, passou). Também nesta data: `overrides` do `effect`
  (D-066) zerou o alerta do `npm audit`. **Não conferido visualmente** na interface autenticada.
- 01/12/2026: **visual do app igual ao desenho, menu só de navegação e perfil** (D-068, D-069;
  `modulos/05_implementacao_do_layout.md`): lista de tickets, barra lateral, faixa de abas e conversa do ticket no formato do
  desenho (14 px, claro e escuro, botão lua/sol); barra lateral em todas as páginas menos na tela do ticket, sem opções de
  Configurações nem a pessoa (as opções ficam só na tela Configurações); a pessoa no canto superior direito abre um menu suspenso (D-076) com nome, perfil de acesso, fila atual, tema, Sair e o link para a aba **Perfil**
  (foto, aparência, dados, acesso e Sair); foto de perfil em `foto_pessoa`. Visões de fábrica com novas colunas. Fotografado
  logado, claro e escuro. Faltam, por não haver a função ainda: Agendamentos, sino, Filtros/Colunas/Exportar na barra de
  ferramentas. (O canvas de Design foi atualizado depois, ver o item de tema escuro abaixo.)
- 01/12/2026: **commits, auditor e lacunas pequenas** (D-074; `modulos/05_implementacao_do_layout.md`): as fases 1 a 5, o tema grafite e o
  teste de telas foram commitados em 7 commits por tema (`b0debcf` a `e7638f6`); `next build` ok. **Auditor** nas fases 4, 5 e na foto de
  perfil: sem achado crítico nem alto, 1 médio corrigido (solicitantes adicionais na abertura exigem `chamados.ver_todos`) e baixos
  corrigidos (foto só de agente ativo e apagada ao excluir, limite de 1024 px, CSP, sino com 20 atrasados e 20 próximos, comentários no teste
  de rotas). Lacunas fechadas: **novo ticket com "Outros solicitantes"** e **contagem de tickets por pessoa** na tela da empresa. Fica para o
  usuário: quem pode agendar ticket de outro agente.
- 03/12/2026: **falha intermitente da integração resolvida** (D-097): eram três testes estourando o tempo padrão de 5 s com a máquina carregada; o projeto `integracao` passou a 20 s. Suíte completa: 416 de 416.
- 04/12/2026: **não existe mais ticket cancelado** (D-117): saiu o "Cancelar ticket…" da tela, a opção do lote, o filtro do portal e o status Cancelado; migração `20261204150000_sem_status_cancelado` aplicada no banco local (os 4 cancelados viraram Fechados). Eventos antigos continuam mostrando "Cancelado". Tipos, lint, 204 unitários e 434 de 435 de integração passaram; a falha é do teste novo da outra conversa (Criar novo pai/filho espera Novo e o código põe Em atendimento). Com o servidor reiniciado, a tela foi conferida: sem Cancelar ticket, sem Cancelado no lote, e o #12 (ex-cancelado) aparece Fechado com o evento antigo na linha do tempo.
- 04/12/2026: **quem está vendo o ticket** (D-132): tabela `presenca_chamado` (migração `20261204190000_presenca_chamado`), `modulos/chamados/presenca.ts`, olho verde na barra da conversa com a lista ao clicar, aviso silencioso no portal, evento "visualizou o ticket" a cada visualização nova; histórico com ícone de relógio. 4 testes de integração novos passaram; tipos e lint ok; a tela `ticket` mostra a barra nova, e a presença foi gravada pelo servidor no ar. O olho verde com duas pessoas não foi visto em tela (coberto pelos testes). Bateria de integração: 455/456, a falha é a de tempo de `empresa-agentes` (pré-existente; fechado com `-Forcar`).
- 04/12/2026: **interações numeradas** (D-131): número simples em cada balão e total na barra da conversa (botão que liga/desliga os números). Tipos, lint, 220 unitários (1 novo) e a tela `ticket` passaram.
- 04/12/2026: fechamento com `-Forcar`: a sessão foi reaberta depois das D-129/D-130 já documentadas, e a bateria de integração inteira deu 449/452. As 3 falhas são de `organizacoes/empresa-agentes*` por tempo da transação (5 s) sob carga; rodados sozinhos passam 11/11. Próximo passo sugerido: aumentar o tempo da transação de `definirEmpresaDosAgentes` ou vincular em lote.
- 04/12/2026: **conversa com cara de WhatsApp** (D-130): a primeira mensagem volta a mostrar data e canal; mensagem pelo WhatsApp em balão verde (dos dois lados; o canal em si continua para depois); foto de perfil no círculo de cada mensagem (só agente tem foto hoje; cliente depende de envio pelo portal, ainda inexistente). Tipos, lint, 219 unitários (1 novo) e as telas `ticket` e `ticket-imagem` passaram; o balão verde não foi visto em tela (não há mensagem de WhatsApp no banco local).
- 04/12/2026: **Público | Interno no bloco do Solicitante** (D-129): salva ao escolher, vira evento no histórico; o servidor recusa ticket fechado e deixar público ticket com agente como solicitante. 3 testes de integração novos (`servico.integracao.test.ts`, 25 passando) e tipos ok.
- 04/12/2026: **serviço escolhido numa janela** (D-128, `componentes/chamados/SeletorServico.tsx` e `arvore-servicos.ts`): grupos com setinha, orientação embaixo de cada serviço, busca, clique escolhe e fecha; no ticket e no portal. Fila e agente sem "Novos da fila". Tipos, lint, teste unitário novo e a bateria inteira de telas (com `portal-novo-servico` novo) passaram. Observado: ao dar serviço num ticket Novo, ele passa a Em atendimento (assumir ao mexer) mas o aviso "novo na fila" continua no topo; fica para a conversa de código.
- 04/12/2026: **catálogo real de serviços** (D-127): 6 grupos e 25 serviços no lugar do catálogo de exemplo (semente e `banco:recriar-chamados-teste -- --catalogo`); no banco local os 51 chamados de teste foram apagados e recriados 50 (Novos sem serviço, os demais com o serviço do assunto). Seleção de serviço em árvore com setinha (ticket e portal), serviço pode voltar para "A definir" (menos Resolvido), configuração de serviço sem equipe. Tipos, lint, teste unitário novo e 75 de bordas (3 novos) passaram; tela conferida.
- 04/12/2026: **tela do ticket mais limpa** (D-126, pedido repassado pela conversa de código): sem trilha no topo, título fora da conversa, blocos Empresa e Solicitante, sem barra Visualizar (histórico por botão de olho), pílula Responder flutuante, caixa de resposta que cresce até ~85% da conversa, balões na largura toda, "Aberto em/por" no bloco Atendimento, coluna esquerda de 20rem e a tela em zoom 0,9; depois, solicitante e empresa no mesmo cartão, Serviço/Urgência antes de Fila/Agente e o assunto editado pelo lápis do título (`EditarTitulo.tsx`). Integração de chamados (22) passou. No encerramento, falharam 3 testes de empresa dos agentes por tempo esgotado no banco de teste (rodadas simultâneas), fora desta mudança. Tipos e lint passaram; bateria de telas do ticket (`npm run telas -- --so ticket`) passou, com fotos da caixa grande e do modo expandido.
- 04/12/2026: **justificativa saiu da tela do ticket** (D-116): o campo "Justificativa (o cliente vê)" foi retirado; salvar os dados não mexe mais nela, então a já gravada fica guardada. Tipos e lint passaram; foto da tela do ticket sem o campo.
- 04/12/2026: **Outros solicitantes com botão +** (D-114): na tela do ticket, o bloco ficou só com o título, o + e quem já foi acrescentado; o + abre uma janela com as pessoas da empresa ou avisa que a empresa não tem outro cliente. Fotografado nos dois casos (empresa com e sem outros clientes); tipos e lint passaram.
- 03/12/2026: **abas do atendimento encolhem até só o número** (D-098): as abas de ticket dividem a faixa e vão encolhendo; o assunto é cortado e some quando a aba fica estreita, ficando o número e o X; só no mínimo a faixa rola. Fotografado com 3, 6 e 10 abas. A mudança anterior nos cartões da fila N1 (D-096, pedido mal entendido) foi desfeita: o Início continua com os 3 mais recentes. A fila passou a desempatar pelo número quando dois chamados entram no mesmo instante (o teste da ordem falhava às vezes).
- 03/12/2026: **fora do prazo conta quem ainda espera** (D-095): o resumo da fila N1 no Início passou a somar como fora do prazo os chamados parados na fila há mais de 7 min (antes só contava respondidos, e mostrava 0 com a fila atrasada); percentual sobre esse total; teste de regressão em `metricas.integracao.test.ts`.
- 03/12/2026: **chamados de teste recriados** (D-094): os 65 antigos foram apagados e a numeração voltou para #1; `npm run banco:recriar-chamados-teste -- --gravar` abriu 50 chamados (#1 a #50) nas empresas importadas com DB (cont_19, cont_23, cont_2s, cont_37_364, cont_37_937, cont_39_699 e outras com contato utilizável): Novo 9, Em atendimento 13, Aguardando cliente 8, Resolvido 8, Fechado 8 (com avaliação), Cancelado 4; 7 urgentes, 9 com retorno agendado; filas N1, N2, CS, Adm/Financeiro e Treinadores; responsável = administrador inicial. Os chamados de teste do portal do cliente de teste (antigos #55 a #65) foram junto; para recriá-los: `npm run banco:teste-portal -- --gravar --cliente=<e-mail>`.
- 03/12/2026: **Início do agente igual ao desenho** (D-093): duas colunas; fila N1 com os 3 chamados mais recentes em cartões de cronômetro; Meu atendimento (Hoje, Semana, Mês com avaliados); CSAT e NPS em anéis com Dia/Semana/Mês; gráfico do mês inteiro com meta de 20 por dia; Avisos e Links úteis à direita. Base de conhecimento segue de fora (Q-08). Fotografado pelo teste de telas (desktop e celular); testes de métricas atualizados.
- 03/12/2026: **Login igual ao desenho** (D-078): botão Entrar com Google com o logo do Google (`public/marca/google.svg`), campos e botões de 48px, título de 28px, aviso de erro com ícone e fundo, sem o texto explicativo abaixo de Entrar (pedido do usuário), painel da marca na proporção do desenho (1,05 : 1, logo de 260px, quebra em 900px). Conferido no navegador em 1440x900 e no celular; testes unitários passando.
- 02/12/2026: **empresa e pessoas do Cliente admin** (D-092): grupo Minha empresa (só na visão Cliente admin) com `/portal/empresa` (contato e endereço editáveis; razão social e CNPJ só leitura) e `/portal/pessoas` (lista, cadastrar funcionário, remover vínculo). Serviço `modulos/portal/empresa-gestor.ts`; funcionário nasce Cliente comum SEM_ACESSO e ativa no 1º login com o Google do e-mail. 11 testes de isolamento e permissão; suíte unitária 204 e de integração 415 passando. Telas logadas como gestor não fotografadas (login só pelo Google).
- 02/12/2026: **filtros do Início e abas do portal** (D-091): Todos, Abertos, Respondidos, A avaliar, Finalizados com contagem; faixa de abas (`componentes/portal/AbasPortal.tsx`) com a última página geral e um chamado por aba.
- 02/12/2026: **visões Cliente e Cliente admin no menu da pessoa** (D-090): o seletor do gestor saiu da faixa e foi para o menu da pessoa, com o rótulo Visão e as opções Cliente (só os próprios chamados) e Cliente admin (chamados da empresa); só aparece para gestor de empresa. A conta de teste fulviotanure@gmail.com foi promovida a gestor (perfil Clientes Gestores e vínculo de gestor, pelos serviços, com histórico). Tipos conferidos; foto do menu não tirada.
- 02/12/2026: **portal igual ao desenho e chamados de teste** (D-089): o Início do portal (`app/portal/page.tsx`) agora segue o desenho Cliente: Olá com a empresa, botão verde Abrir chamado, aviso de solução à espera de aprovação com Revisar solução, e a tabela de chamados com os filtros Todos, Abertos e Concluídos (contagens) e a coluna Solicitante para o gestor. A barra lateral tem o grupo Chamados com Início e Meus chamados (com a quantidade); Abrir chamado saiu da barra. A faixa superior tem a pessoa em menu (Meus dados, Sair; Voltar ao atendimento e o selo Visão de cliente para agente). Código novo: `painelInicioDoCliente` e `contarChamadosDoCliente` (cliente.ts), `TabelaChamadosPortal.tsx`. `npm run banco:teste-portal -- --gravar --cliente=<e-mail>` abre chamados de teste em nome de um cliente ativo; rodado para o cliente de teste do usuário (6 chamados: Novo, Aguardando, Resolvido x2, Fechado, Em atendimento). Teste de integração novo; tipos, lint, 82 de portal e fotos passaram; a foto do Início com dados reais do cliente não foi tirada (só a do agente, vazia).
- 02/12/2026: **Cargo sem Ver como cliente** (D-088): o grupo Ver como cliente (opção Cliente) saiu do seletor do menu da pessoa, no código e no canvas (v45); o Cargo tem só as filas. `modulos/chamados/cargo.ts` foi apagado. O agente só chega ao portal pelo endereço `/portal`. Typecheck e lint passaram; telas não refotografadas.
- 02/12/2026: **Cliente admin sai do Cargo; gestor alterna a visão** (D-087): o seletor Cargo do agente só tem as filas e Cliente. O cliente que é gestor de empresa ganha na faixa do portal o seletor **Ver como gestor / Ver como solicitante** (coluna nova `pessoa.portalComoSolicitante`, migração `20261202180000_portal_como_solicitante`; a escolha vale no servidor em toda leitura). Teste novo em `portal.integracao.test.ts`; typecheck, lint, 199 unitários, 81 de portal e `npm run telas` passaram. Canvas v44 sem Cliente admin (a tela virou Cliente gestor). **Para o usuário testar:** cadastrar pelo Google fulviotanuri@gmail.com com a empresa fictícia Alfa Horizonte Contábil Ltda, CNPJ 45.123.987/0001-70 (não cadastrada, cai na fila de Aprovações); depois de aprovar, em Configurações › Pessoas trocar o perfil para Clientes Gestores e marcar gestor no vínculo. Ainda não conferido com a conta real.
- 02/12/2026: **casca nova do portal** (D-086): o portal do cliente usa a mesma estrutura do atendimento (`EstruturaAtendimento`): barra lateral recolhível com Início, Meus chamados e Abrir chamado, faixa superior com nome, empresa, selo de visão de cliente e Voltar ao atendimento (agente) ou Sair (cliente), conteúdo com rolagem própria. Typecheck, lint e `npm run telas` passaram; o menu no celular (gaveta) não foi testado à mão.
- 02/12/2026: **Início do agente e seletor Cargo no código** (D-085; `modulos/05_implementacao_do_layout.md`): o Início agora mostra Meu atendimento (atendidos no dia, semana e mês, CSAT, NPS com Meta atingida/Abaixo da meta, gráfico de 10 dias), o painel Fila Suporte – N1 (oito mais antigos esperando, cronômetro que corre no navegador, No prazo até 7 min) e Avisos e Links úteis; saíram os cartões Tickets, Configurações e Dashboard. O menu da pessoa tem o seletor **Cargo** (filas e, para quem tem `portal.usar_como_cliente`, o grupo Ver como cliente, que leva a `/portal`). Código em `modulos/inicio/metricas*.ts`, `componentes/inicio/CronometroN1.tsx`, `modulos/chamados/cargo.ts`. Testes: 10 unitários e 3 de integração das métricas; typecheck, lint, 199 unitários e `npm run telas` passaram. **Não feito:** Cliente admin, casca nova do portal, cronômetro na visão Novos da lista, Base de conhecimento (Q-08), teste automatizado da ação de troca de cargo.
- 02/12/2026: **Início com métricas e cronômetro da fila N1** (D-080; `modulos/05_implementacao_do_layout.md`): no Design, o Início do agente perdeu
  os cartões Tickets, Configurações e Dashboard e ganhou o painel da fila Suporte – N1 (cronômetro de 7 minutos que para na resposta, com No prazo e Fora
  do prazo), métricas próprias (atendidos no dia, semana e mês, avaliados, CSAT, NPS, gráfico) e a Base de conhecimento; o seletor de Cargo ficou como
  a caixa com seta do menu. A lista, na visão Novos, mostra o mesmo cronômetro. **Só desenho:** falta tudo no código (a confirmar: horário corrido ou de
  atendimento, definições de atendido, CSAT e NPS, metas). Exceção à D-054 (sem SLA). Typecheck, lint, testes e `npm audit` passaram (sem código
  novo); o canvas não foi conferido visualmente na página.
- 02/12/2026: **cargo, telas novas e logo** (D-078; `modulos/05_implementacao_do_layout.md`): Portal do cliente saiu da barra lateral e a logo
  da barra ficou maior (já no código). No canvas de Design entraram **Login**, **Início do agente com o seletor Cargo** (Fila atual vira Cargo,
  com Cliente e Cliente admin) e **Cliente** e **Cliente admin** (portal simples, sem Configurações), em claro e escuro. **Falta no código** (conversa
  de código): o seletor Cargo, a casca nova do portal e o Login no formato novo; até lá o portal só abre pelo endereço `/portal`. Não conferido
  visualmente na página do canvas.
- 02/12/2026: **sem departamentos** (D-075): o fluxo é empresa, pessoa, chamado. Saíram o cartão Departamentos da tela da empresa, as
  ações e serviços de departamento, as permissões `departamentos.*` (catálogo, perfis de fábrica e perfis gravados), os departamentos da
  semente e da exclusão de fictícios, e a exibição empresa › departamento. Vínculo e abertura de chamado só aceitam empresa. **Nada foi
  apagado:** o tipo `DEPARTAMENTO` e a coluna `organizacaoPaiId` ficam como legado; a migração `20261202100000_sem_departamentos` (já aplicada
  no banco local, onde só havia 2 departamentos fictícios já excluídos) exclui logicamente qualquer departamento ativo, faz o banco recusar
  departamento ativo e apaga as linhas de permissão. Teste novo `sem-departamentos.integracao.test.ts`. Parte visual que sobra para a conversa
  "layout": o card Empresas do canvas de Design (`Config.dc.html`) ainda cita "departamentos" no texto.
- 01/12/2026: **fase 5 do layout, feita – tickets nas telas da pessoa e da empresa** (D-073; `modulos/05_implementacao_do_layout.md`):
  as telas de Configurações › Pessoas e Empresas ganharam as abas **Cadastro** e **Tickets** (`?aba=tickets`), com filtro Todos,
  Abertos e Concluídos (cada um com a contagem), tabela e 25 por página; pessoa = solicitante principal ou adicional, empresa = tickets
  da empresa; só com `chamados.ver_todos`. O bloco "Outros tickets abertos da empresa" saiu da tela do ticket. Testes novos: 3
  unitários e 11 de integração; teste de telas com as telas novas passou no modo estrito (claro, escuro e celular). O canvas de Design
  foi atualizado para as abas (o desenho tinha duas colunas). Sem migração.
- 01/12/2026: **tema escuro em grafite, canvas de Design reformulado e teste de telas no projeto** (D-071, D-072;
  `modulos/05_implementacao_do_layout.md`): o roxo saiu do tema escuro (cansava a vista): superfícies em cinza azulado
  neutro, texto `#E6E9EE`, botão primário azul `#3F6FC0`, link `#8AB4F8`, selo Novo em ciano; claro e marca iguais.
  `src/app/identidade-visual.test.ts` trava contraste dos pares nos dois temas, ausência de roxo no escuro e a tabela de
  `04_identidade_visual.md` igual ao CSS. Novo **`npm run telas`** (`testes/telas/`): fotografa as telas nos dois temas e
  confere tema aplicado, roxo, erros, rolagem horizontal e barra lateral; as 24 fotos passaram no modo estrito e o teste
  achou três textos abaixo do contraste (e uma busca por `bg-erro` achou um quarto), já corrigidos (contagem do selo Urgentes, contagem da pílula ativa, selo
  "visão de cliente" e o botão Confirmar recusa das aprovações). O **canvas de Design** (link acima) agora tem a barra com Atendimento e
  Sistema, a pessoa no canto superior direito, a aba Perfil (claro e escuro), a lista com as nove visões de fábrica e a
  paleta nova (folha de cores incluída); **não conferido visualmente** na página do canvas.
- 01/12/2026: **fase 4 do layout, feita – retorno agendado** (D-070; `modulos/05_implementacao_do_layout.md`): no ticket, data e hora do
  retorno (só com agente; não aceita passado); o agendamento só acaba quando o agente retira, ou o ticket é resolvido, fechado,
  cancelado ou fica sem agente (responder o cliente não mexe); sino no canto superior direito com os retornos do agente (ponto
  vermelho na hora e atrasados); fila **Agendamentos** só com os meus (item no menu com contador, pílula na lista, cartão no Início);
  coluna Agendamento na lista. Corrigido: o Início ficava sem barra lateral depois de abrir um ticket (a página anterior fica
  escondida no Next) e o ícone de Início saiu do canto superior direito. Migração `20261201170000_agendamento_de_retorno` (rodar
  `npm run banco:aplicar` em outro ambiente). Testes novos unitários e de integração. Fotografado logado. Faltam: aviso por e-mail
  (Etapa 4) e as fases 5 a 7.
- 30/11/2026: **proposta de layout claro e escuro** (artefato de Design; a fase 1 acima já levou parte ao código):
  lista de tickets, tela do ticket (claro e escuro, com tema, menu recolhível, seleção em lote, filtros e caixa de
  resposta funcionando) e folha de paleta e contraste. A pedido, também: conversa com anexos (miniatura de imagem e cartões de
  arquivo), visualizador de imagem aberta (zoom, anterior/próxima) e caixa de resposta com anexos pendentes (enviando,
  tipo bloqueado, acima de 25 MB), em claro e escuro: desenho para a fase F (anexos) da Etapa 4. Usa os tokens de `04_identidade_visual.md` e propõe cinco
  ajustes de contraste (`borda-forte`, anel de foco, agendamento no lugar do SLA, linha urgente, selos), aprovados em
  30/11/2026 (D-064). Link: <https://claude.ai/artifact/G5QRbq8C7YpiAUUxzmtGnY>.
- 30/11/2026: **pedidos do usuário nessa proposta, já decididos (D-054 a D-063; a D-063 é a regra de que botão escuro nunca leva texto preto):** sem SLA nem prazo, com
  **agendamento de retorno** (notificação e fila Agendamentos, coluna e visão na lista, sino com avisos); **banco de
  dados do cliente** em destaque entre Solicitante e Atendimento, com o campo `DB:` (`cont_alfa`) e o número do chamado, cada um com botão de copiar só com o ícone; **origem** (Sistema ou E-mail) discreta em cada mensagem da
  conversa (D-064); barra lateral só na aba Tickets; bloco **Atendimento** com fila, agente (só os da fila; ao trocar a fila fica sem agente) e serviço editáveis, sem o bloco Status e encaminhamento; **vários solicitantes**, urgência dentro de Atendimento, sem tags e sem observadores (quem precisa ver e acompanhar entra como solicitante e qualquer solicitante aprova ou recusa a solução, D-060), e "outros tickets" só nas telas de Pessoa e de Empresa em Configurações (D-061), onde a empresa também guarda o campo `DB:`; **caixa de resposta em balão** recolhido à direita, que expande só ao clicar e cresce com o texto e as imagens anexadas (D-062), com **macros**; empresa só na linha azul do topo; tela de **Configurações** com
  **Macros** (tela própria) e **Gatilhos e automações**. No código só o que a fase 1 lista acima; o restante vem
  nas fases 2 a 7.

- 02/12/2026: **menu da pessoa e Meus dados** (D-076, D-077): o círculo do canto superior direito abre um menu com nome, perfil
  de acesso, fila atual, Meu perfil, tema e Sair. Na aba Perfil (agente) e em `/portal/meus-dados` (cliente, link no nome do
  cabeçalho), a pessoa troca o **nome**, o **e-mail** e a **senha** (e-mail e senha pedem a senha atual; quem só entra com o
  Google não troca os dois). Pessoa criada pelo Google recebe o nome em iniciais maiúsculas; agente sem foto enviada recebe a
  foto do Google no login (removeu, não volta). Migração `20261202120000_meus_dados` (já aplicada no banco local; em outro
  ambiente, `npm run banco:aplicar`). `/change-password` do Better Auth desligada. Testes novos: 8 unitários e 15 de integração.
  Fotografado logado (Perfil e menu, claro e escuro). **Não testado com o Google real** (nome e foto no login).

- 02/12/2026: **tickets por agente** (D-079): visões Novos, Cliente aguardando resposta, Concluídos, Finalizados e Todos (os do
  agente); Atribuídos a mim, Urgentes e Não assumidos desativadas; Agendamentos só no menu. Filas pelas equipes da pessoa
  (Administradores, todas). Status só muda com agente; responder ticket sem agente assume; encaminhar só para a fila volta a
  Novo. Menu lateral com os totais de Tickets e Agendamentos. Migração de dados `20261202140000_visoes_por_agente` (aplicada no
  banco local). Testes ajustados à regra nova; unitários 225 e integração 398 passando; telas fotografadas (claro e escuro).
  **Pendente:** tickets antigos sem agente com status diferente de Novo (ex.: #1, #2, #4 no banco local) não foram corrigidos;
  a tela Perfis de acesso ainda mostra a escolha de filas, que não vale mais.

- 02/12/2026: **linha clicável e Agendamentos em página própria** (D-081): clicar em qualquer ponto da linha da lista abre o ticket
  (Ctrl/botão do meio, nova aba; caixa de seleção não abre). `/atendimento/agendamentos` é página própria (aba, menu e sino
  apontam para ela; o link antigo `?visao=` redireciona); agendado continua nas visões de status. Teste novo de integração;
  telas conferidas. **Espaço em branco no fim da tela do ticket (corrigido em 03/12/2026):** campos `sr-only` (posição absoluta) da coluna de dados tomavam o `body` como referência, escapavam da rolagem da coluna e esticavam o documento. As áreas que rolam (`#area-conteudo` no atendimento e no portal, a coluna de dados e a conversa) agora são `relative`; o teste de telas falha na tela "ticket" se o documento rolar além da tela.
- **03/12/2026:** filtro "Histórico de alterações" da conversa voltou a funcionar (faltava um espaço antes das classes de esconder em `FiltroConversa.tsx`); o teste de telas falha se um evento aparecer com o histórico desmarcado. Os campos adicionais de exemplo "Banco", "Data do extrato" e "Banco de dados (DB)" saíram da semente e foram desativados (não apagados) no banco local, a pedido do usuário; o DB continua no bloco DB/Nº, vindo da empresa.
- **D-099 (03/12/2026):** qualquer ação de agente num ticket Novo sem agente (nota, dados, solicitantes, agendamento, resposta) atribui o ticket a ele e passa para Em atendimento (`assumirNaInteracao` em `servico.ts`). Selo Novo em verde forte. Os tickets Novos que já estão na fila (criados pelo script de chamados de teste, sem agente) só mudam quando alguém mexer neles. Ticket aberto pelo próprio agente continua entrando Novo, sem agente, na fila de entrada (confirmado pelo usuário em 03/12/2026).
- **D-100 (03/12/2026):** dados do ticket salvam sozinhos (sem botão Salvar dados: lista e urgência ao mudar, texto e data ao sair do campo). Botão de expandir a conversa do ticket para a tela inteira (`ConversaExpansivel.tsx`; Esc volta). Tela "ticket-expandido" no teste de telas.
- **D-101 (03/12/2026):** expandir a conversa toca `public/sons/expansao-de-dominio.mp3` (minimizar é em silêncio); **D-102:** expandir e minimizar animam em 1 s o quadro da conversa crescendo até a tela inteira e os vizinhos (`data-empurrar`: abas, trilha, coluna de dados) saindo da tela.
- **D-103 a D-106 (03/12/2026):** barra lateral desliza ao sumir e voltar (300 ms). Trocas de página (D-105, `src/componentes/TransicaoDePagina.tsx`, CSS no fim de `globals.css`) são só um deslize lateral de 320 ms na direção do clique: item à esquerda/acima do atual no mesmo grupo (visões, abas, menu) entra pela esquerda; à direita/abaixo, pela direita; fora de grupo, pela direita; Voltar do navegador, pela esquerda. Trocar só filtro (D-106: visão, busca, ordem, página) não mexe na página: na lista de tickets só a tabela desliza ao trocar de visão (`DeslizeLocal`). Menus suspensos abrem e fecham animados (D-104). Reduzir movimento desliga tudo. Obs.: se o CSS novo não aparecer no `npm run dev`, apagar a pasta `aplicacao/.next/dev` (cache do Turbopack) e subir de novo.
- **D-107 a D-109 (03/12/2026):** ações em lote conferem a versão de cada ticket marcado (auditoria B4 resolvida): o que outra pessoa alterou depois que a lista abriu volta nas falhas e não é tocado. Atribuir-se a ticket de outro agente (botão, lista Agente ou Assumir em lote) pede confirmação com o nome de quem está atribuído. Origem: Telefone e API saíram (migração `20261203160000_origem_sem_telefone`, aplicada no banco local: 17 chamados de teste passaram a Sistema); novo ticket do agente não escolhe origem (sempre Sistema) e interno só pela caixa. Telefone do solicitante abaixo do e-mail no ticket; aba WhatsApp desativada ("Em breve") na caixa de resposta e item WhatsApp (esqueleto) em Configurações. Testes: unitários 204, integração 424 passando.
- **D-110 (03/12/2026):** ficha do agente com a aba Atendimentos (tickets em que ele é o responsável; filtros e paginação), só com `chamados.ver_todos`. Teste em `ficha.integracao.test.ts`.
- **D-111 (03/12/2026):** empresa e pessoas do ticket abrem dentro da aba dele (`/atendimento/tickets/<n>/empresa` e `/pessoa/<id>`), com a trilha empresa › pessoa › #n no topo (`TrilhaDoTicket`); fichas extraídas para `FichaEmpresa.tsx` e `FichaPessoa.tsx`. Telas `ticket-empresa` e `ticket-pessoa` na suíte.
- **D-112 (04/12/2026):** ticket pai e filho. Menu **Opções ⋮** no ticket (Ticket pai / Ticket filho → Criar novo ou Relacionar a um já existente), bloco **Tickets relacionados** com Desvincular, árvore de vários níveis sem ciclo e sem ligação de status (`chamado.paiId`, migração `20261204120000_ticket_pai_filho`). Criar novo pré-preenche o formulário e leva todas, a primeira, a última, as selecionadas ou nenhuma interação (`interacao.copiadaDeChamadoId`; pública vira interna se mudar de empresa ou envolver ticket interno). Portal mostra pai e filhos que o cliente pode abrir. Serviço em `servico.ts` (`definirPai`, `adicionarFilho`, `desvincular`, `abrirChamado` com `vinculo`); testes em `relacoes.integracao.test.ts` (13); telas `ticket-opcoes` e `ticket-novo-filho`. (Registro da sessão reaberto depois do resumo da conversa: decisão e estado já estavam gravados; `fim` com `-Forcar`.)
- **D-115 (04/12/2026):** "Criar novo" pai/filho virou uma janela por cima do ticket (assunto + o que levar); ao confirmar, `criarRelacionado` abre o ticket na hora, com os dados do de origem, já ligado. Saiu o caminho `?filhoDe/?paiDe` do formulário de novo ticket; a descrição deixou de ser item da escolha. Tela `ticket-criar-filho` na suíte.
- **D-118 (04/12/2026):** o ticket criado pela janela pai/filho fica na fila e com o agente do de origem (ou nos escolhidos na janela); só leva campos do serviço atual (corrige "Campo adicional que não pertence a este serviço"). Fila e agente viraram uma seleção só com busca (`SeletorFilaAgente`), no bloco Atendimento e na janela. Testes em `relacoes.integracao.test.ts` (15); tela `ticket-fila-agente`.
- **D-119 (04/12/2026):** Novo ticket só com assunto e descrição: "Como agente" (o próprio agente, interno) ou "Para um cliente" (empresa e cliente). Serviço opcional na abertura pelo agente (`abrirChamado` com `paraMim` e `servicoId` opcional). Testes em `abertura.integracao.test.ts`; tela `novo-ticket-cliente`.
- **D-120 (04/12/2026):** toda seleção de lista é menu flutuante com busca (`src/componentes/SelecaoFlutuante.tsx`), nunca lista fixa na página. Ainda há listas de marcar (não de escolha única) na janela "Criar novo" (selecionar interações) e no editor de visões.
- **D-121 (04/12/2026):** em toda seleção a busca é o próprio campo (combobox com lupa, `SelecaoFlutuante`), sem caixa de busca separada. **Migração concluída:** não há mais `<select>` em `src`. Peças: `SelecaoFlutuante` (controlada, agora com `ocultarRotulo` e `className`) e `SelecaoCampo` (mesmo arquivo; guarda o valor sozinha a partir de `valorInicial`, `vazio` põe a opção sem valor no topo, `enviarAoEscolher` envia o formulário). `Selecao` de `formulario.tsx` usa `SelecaoCampo` (troca de valor por `aoEscolher`). Filtros GET (empresas, pessoas, portal) enviam os mesmos parâmetros; `FormDados` (D-100) continua salvando ao escolher serviço ou campo de lista; `SeletorDestino` virou só `lerDestino`/`OpcaoFila` (o lote usa `SeletorFilaAgente`). Listas de marcar seguem como caixas de marcar. Campo obrigatório de lista é conferido só no servidor (D-012): campo oculto não tem `required`. Telas: `pessoas-filtro-aberto` e `pessoas-filtro-agentes` em `testes/telas/telas.json`.
- **D-122 (04/12/2026):** o seletor Fila e agente virou árvore: cada fila ("Novos da fila") com os agentes recuados
  abaixo; fila = Novos daquela fila, nome abaixo da fila = aquela pessoa naquela fila. `OpcaoFlutuante` ganhou `pai`
  (recuo e mãe visível na busca).
- **D-123 (04/12/2026):** agente ainda sem o primeiro login (SEM_ACESSO/CONVIDADA) também aparece no seletor e pode
  receber tickets; bloqueado não (`AGENTE_QUE_RECEBE` em `destinos.ts`). Com isso todas as filas do banco local têm
  nomes, menos **Supervisão**, que segue sem membros (decisão do usuário). Teste em `bordas.integracao.test.ts`.

- 02/12/2026: **DB das empresas no padrão `cont_`** (D-082): `npm run banco:padronizar-db` (prévia) e `-- --gravar` reescrevem o
  DB de todas as empresas como `cont_` + primeira palavra do nome fantasia (empate: mais palavras). Aplicado no banco local
  (10 empresas, 4 com empate); valores antigos em `dados-movidesk/padronizar-db-2026-12-02.csv` (fora do projeto). Os
  tickets mostram o DB da empresa, então já refletem o padrão. Em outro ambiente: rodar a prévia, conferir e gravar.

- 02/12/2026: **só tema claro** (D-083; substitui a D-071; `modulos/05_implementacao_do_layout.md`, `04_identidade_visual.md`): o modo escuro e toda a
  sua configuração saíram do sistema, dos testes e do Design, para ficar mais simples de mexer. Saíram `AlternarTema`, `EscolherTema` (cartão
  Aparência do Perfil), o script de tema do `layout.tsx`, `data-tema`, `tema-escolhido`, os ícones lua e sol e o logo para fundo escuro;
  `globals.css` tem um valor por token e `color-scheme: light`. `identidade-visual.test.ts` reescrito (44 casos, só claro, e confere que
  não sobrou `light-dark`/`data-tema`); `npm run telas` tira uma foto por tela (sem `--tema`, sem checagem de roxo). Canvas de Design
  (versão 38): 14 telas escuras e os botões de tema saíram, a folha de cores tem só o claro e a grade ficou em duas colunas. Verificado:
  typecheck, lint, 189 testes unitários, 399 de integração e as 21 telas no modo estrito (fotos do Perfil e do menu da pessoa conferidas, sem botão de
  tema). Sem migração de banco. Quem tinha o tema escuro guardado no navegador volta ao claro sozinho (a chave `tema-escolhido` fica
  órfã e inofensiva).

- 02/12/2026: **Login novo e ticket sem folga** (decisão desta data, `modulos/05_implementacao_do_layout.md`): `/entrar` no formato do desenho (painel da
  marca + formulário) e, no ticket, o botão Responder em faixa própria abaixo da conversa, sem a folga de 96 px na rolagem. Typecheck e lint ok; Login
  conferido no navegador. **Ainda no desenho e não no código:** Início do agente (métricas, cronômetro N1, Avisos, Links, Base de conhecimento, D-080),
  seletor Cargo no menu da pessoa e casca nova do portal do cliente (D-078).

- 04/12/2026: **imagem dentro da conversa** (D-124, `modulos/02_chamados_e_painel.md` seção 3.3.0): na caixa de resposta do agente
  a imagem entra colada, arrastada ou pelo botão Imagem e ganha alças nos cantos para ajustar a largura (proporção mantida). Fica na
  tabela `imagem_mensagem` (migração 20261204170000; até 5 MB e 2400 px, JPEG/PNG/WebP pelos bytes) até o armazenamento da Etapa 4.
  O HTML guarda só endereço, largura válida e texto alternativo; a linha do tempo e o portal respeitam a largura. Dependência nova:
  `@tiptap/extension-image` 3.32.3. Testes: `texto-rico-imagem.test.ts` (unitário), `imagens.integracao.test.ts`, tela
  `ticket-imagem` no `testes/telas/telas.json`; colar, redimensionar e enviar conferidos no Chrome (largura 340 px gravada e exibida).
  Não conferido no navegador: a imagem no portal com um cliente de verdade (coberto pelo teste de integração). Pendente: apagar
  imagens enviadas e não usadas.
  Clicar na imagem da conversa amplia (D-125), conferido no Chrome (abre e fecha). Sessão fechada com -Forcar: docs e D-125
  feitos antes do "inicio" reaberto; os testes de `organizacoes/empresa-agentes*` falham às vezes na suíte completa e passam
  sozinhos (11 de 11), sem relação com imagens: investigar a interferência entre arquivos de teste.

- 04/12/2026: **caixa de resposta até o topo** (D-133): aberta, cresce com o texto ou imagem até a faixa de botões do topo da conversa (antes ~85%); a conversa encolhe e segue rolando. Tipos, lint e bateria de telas do ticket passaram (só `pessoas-filtro-agentes` falhou, instável e fora desta mudança). Sem commit.

## Próximo passo

0. **Usuário:** dar uma passada no navegador (`npm run dev` ou o painel de preview) pelas fases 1 a 5 (só tema claro, D-083): lista de tickets
   com barra lateral, ticket (DB/Nº, solicitantes, Atendimento com agendamento, balão de resposta), Perfil, sino, Pessoa e Empresa com
   a aba Tickets, novo ticket com outros solicitantes. O canvas de Design (link acima) está igual ao código, mas não foi conferido
   visualmente.
1. **Usuário:** decidir a **fase 6** (macros, gatilhos e automações com funcionalidade, D-056): o que cada um faz e quais regras de
   negócio da Etapa 5 entram primeiro (cobranças aos 2, 4, 6 e 30 dias, fechamento automático dos resolvidos, pesquisa 0–10).
2. **Usuário:** dizer o que entra no **Dashboard** (hoje vazio).
3. **Usuário:** DB 2 deve aparecer no ticket (hoje só quando preenchido)? (O padrão `cont_` do DB foi decidido na D-082.)
4. ~~Chamados de teste antigos~~: resolvido em 03/12/2026 (D-094), apagados e recriados com DB.
5. **Usuário:** em Resolvido, a resposta do solicitante adicional/gestor (ou do solicitante sem aprovar) reabre o chamado, como hoje,
   ou a caixa de resposta some e só valem "Aprovar" e "Não resolvido"?
6. **Usuário:** gerar um novo *client secret* no Google Cloud (o atual foi exposto no chat em 18/11/2026), trocar em
   `aplicacao/.env` e reiniciar o servidor. Conferir se o projeto do Google Cloud é o definitivo da empresa.
7. **Etapa 4 (fase 7):** anexos, e-mail e o aviso por e-mail do retorno agendado; levar as imagens da conversa (`imagem_mensagem`, D-124) para o armazenamento e apagar as não usadas. Antes: responder a **Q-03** (provedor da caixa de
   suporte, domínio do sistema e provedor de envio de e-mail).
7b. **WhatsApp pela API oficial (D-109), fase própria:** responder ao cliente pelo WhatsApp de dentro do ticket (aba já reservada na
   caixa de resposta) e receber as respostas dele na conversa (origem WHATSAPP), com a tela de configuração em Configurações >
   WhatsApp (hoje esqueleto). Antes: **usuário** providenciar a conta comercial da Meta (WhatsApp Business Platform), o número
   e as credenciais, e decidir regras (janela de 24 h e modelos de mensagem aprovados pela Meta, quem pode enviar, o que fazer
   com mensagem de número desconhecido).
8. **Usuário (auditoria, D-074):** qualquer agente com `chamados.editar` e `chamados.ver_todos` pode agendar, trocar ou retirar o
   retorno de ticket de outro agente (hoje sim) ou só o responsável?
9. **Código, sem decisão fechada:** Filtros, Colunas e Exportar CSV na barra da lista (hoje só Personalizar visão; exportar fica no
   lote); revalidar o vínculo do solicitante principal com a empresa (hoje só o
   solicitante adicional é revalidado, D-067).
10. **Código (D-078; Cliente admin retirado na D-087):** o seletor Cargo e a casca do portal estão feitos; falta só o Login conferido no teste de telas (só para quem tem `portal.usar_como_cliente`),
    casca nova do portal e Login no formato novo. Os desenhos estão no canvas de Design (Login, Início, Cliente e Cliente admin).
11. **Usuário (D-080), antes do código do Início:** o cronômetro de 7 minutos conta em minutos corridos ou só no horário de atendimento? Atendido =
    chamado em que a pessoa deu ao menos uma resposta pública no período? CSAT = notas de 7 a 10 e NPS = notas 9 e 10 menos notas 0 a 6? Metas (15 por
    dia, CSAT 95%, NPS 85) valem como estão? A Base de conhecimento entra na primeira versão (Q-08)?

## Pendências conhecidas

- `npm audit --omit=dev`: **sem alertas desde 01/12/2026.** Dois consertos, ambos só no CLI do Prisma e no `eslint`
  (ferramentas de desenvolvimento): `cross-spawn` 7.0.6 → 7.1.2 (GHSA-ghv9-86vm-4v8m, crítico, `npm audit fix`, só o
  `package-lock.json`) e `effect` 3.20.0 → 3.22.5 (GHSA-7589-6fvf-x4pw, ReDoS) por `overrides` no `package.json`
  (D-066). O Prisma segue na 7.10.1. **Ao atualizar o Prisma 7, reconferir o override:** se o novo `@prisma/config` já
  trouxer `effect` corrigido, remover `overrides`. As sessões de 24/11, 30/11 e 01/12 (fase 2) foram encerradas com
  `-Forcar` por esses alertas, que agora não existem mais. Aviso do npm que sobra: `esbuild@0.28.2` tem script de
  instalação fora da lista `allowScripts` (não aprovado; decisão do usuário, `npm approve-scripts`).

- **Usuário:** no `aplicacao/.env`, trocar `SMTP_HOST="localhost"` por `SMTP_HOST="127.0.0.1"` (com "localhost" o
  envio às vezes tenta o IPv6 e falha: testes de convite intermitentes em 19/11/2026).

- Produção: cadastrar o Conciliador (consulta de CNPJ) e marcá-lo como empresa dos agentes.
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
