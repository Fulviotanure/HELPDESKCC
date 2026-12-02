# Estado Atual

Atualizado em 30/11/2026. Lido no **início** de toda sessão e reescrito no **fim** (`automacao/sessao.ps1`).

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
  Configurações nem a pessoa (as opções ficam só na tela Configurações); a pessoa no canto superior direito abre a aba **Perfil**
  (foto, aparência, dados, acesso e Sair); foto de perfil em `foto_pessoa`. Visões de fábrica com novas colunas. Fotografado
  logado, claro e escuro. Faltam, por não haver a função ainda: Agendamentos, sino, Filtros/Colunas/Exportar na barra de
  ferramentas. (O canvas de Design foi atualizado depois, ver o item de tema escuro abaixo.)
- 01/12/2026: **commits, auditor e lacunas pequenas** (D-074; `modulos/05_implementacao_do_layout.md`): as fases 1 a 5, o tema grafite e o
  teste de telas foram commitados em 7 commits por tema (`b0debcf` a `e7638f6`); `next build` ok. **Auditor** nas fases 4, 5 e na foto de
  perfil: sem achado crítico nem alto, 1 médio corrigido (solicitantes adicionais na abertura exigem `chamados.ver_todos`) e baixos
  corrigidos (foto só de agente ativo e apagada ao excluir, limite de 1024 px, CSP, sino com 20 atrasados e 20 próximos, comentários no teste
  de rotas). Lacunas fechadas: **novo ticket com "Outros solicitantes"** e **contagem de tickets por pessoa** na tela da empresa. Fica para o
  usuário: quem pode agendar ticket de outro agente.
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

## Próximo passo

0. **Usuário:** dar uma passada no navegador (`npm run dev` ou o painel de preview) pelas fases 1 a 5 e pelo tema grafite: lista de tickets
   com barra lateral, ticket (DB/Nº, solicitantes, Atendimento com agendamento, balão de resposta), Perfil, sino, Pessoa e Empresa com
   a aba Tickets, novo ticket com outros solicitantes. O canvas de Design (link acima) está igual ao código, mas não foi conferido
   visualmente.
1. **Usuário:** decidir a **fase 6** (macros, gatilhos e automações com funcionalidade, D-056): o que cada um faz e quais regras de
   negócio da Etapa 5 entram primeiro (cobranças aos 2, 4, 6 e 30 dias, fechamento automático dos resolvidos, pesquisa 0–10).
2. **Usuário:** dizer o que entra no **Dashboard** (hoje vazio).
3. **Usuário:** DB 2 deve aparecer no ticket (hoje só quando preenchido)? Os valores de DB importados do Movidesk precisam virar o
   padrão `cont_`?
4. **Usuário:** decidir o que fazer com os 54 chamados de teste ligados aos fictícios excluídos: deixar como estão ou recriar o banco
   local do zero (migrações + inicialização + importações; apaga tudo, inclusive o cadastro do Conciliador, que teria de ser refeito).
5. **Usuário:** em Resolvido, a resposta do solicitante adicional/gestor (ou do solicitante sem aprovar) reabre o chamado, como hoje,
   ou a caixa de resposta some e só valem "Aprovar" e "Não resolvido"?
6. **Usuário:** gerar um novo *client secret* no Google Cloud (o atual foi exposto no chat em 18/11/2026), trocar em
   `aplicacao/.env` e reiniciar o servidor. Conferir se o projeto do Google Cloud é o definitivo da empresa.
7. **Etapa 4 (fase 7):** anexos, e-mail e o aviso por e-mail do retorno agendado. Antes: responder a **Q-03** (provedor da caixa de
   suporte, domínio do sistema e provedor de envio de e-mail).
8. **Usuário (auditoria, D-074):** qualquer agente com `chamados.editar` e `chamados.ver_todos` pode agendar, trocar ou retirar o
   retorno de ticket de outro agente (hoje sim) ou só o responsável?
9. **Código, sem decisão fechada:** Filtros, Colunas e Exportar CSV na barra da lista (hoje só Personalizar visão; exportar fica no
   lote); tickets em que o agente é o responsável na ficha dele; revalidar o vínculo do solicitante principal com a empresa (hoje só o
   solicitante adicional é revalidado, D-067).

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
