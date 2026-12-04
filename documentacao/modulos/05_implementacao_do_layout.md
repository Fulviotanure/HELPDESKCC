# Módulo 05 – Implementação do layout aprovado (30/11/2026)

Leva ao código o layout e os campos decididos no artefato de Design (D-054 a D-064). **Só existe o tema claro (D-083,
02/12/2026): onde este módulo fala em claro e escuro, em botão de tema ou em aparência, valem só o claro e o histórico.** Feito em fases
pequenas, uma por vez, cada uma com testes e documentação. Desenho de referência:
<https://claude.ai/artifact/G5QRbq8C7YpiAUUxzmtGnY>.

## Fases

| Fase | Conteúdo | Situação |
| --- | --- | --- |
| 1 | Tokens de contraste e regra de botão (D-063/D-064); barra lateral só na lista de tickets; bloco Atendimento (fila, agente da fila, serviço, urgência); caixa de resposta em balão; origem em cada mensagem; esqueletos de Macros, Gatilhos e Automações; tela Configurações | **Feita** (30/11/2026) |
| 2 | Campo `DB:` da empresa (já existia como "Banco de dados", agora rotulado DB:) e bloco em destaque no ticket; esconder tags e observadores também no servidor (D-065) | **Feita** (01/12/2026) |
| 3 | Vários solicitantes no ticket (qualquer um aprova ou recusa a solução, D-060); observadores existentes viram solicitantes (D-067). Passa pelo **auditor** (permissões e isolamento entre empresas) | **Feita** (01/12/2026), revisão do auditor registrada abaixo |
| 4 | Agendamento de retorno: campo no ticket, notificação ao agente responsável, fila/visão Agendamentos, sino (D-054, D-070) | **Feita** (01/12/2026) |
| 5 | Telas de Pessoa e de Empresa com os tickets (Todos/Abertos/Concluídos); tirar "outros tickets" da tela do ticket (D-061, D-073) | **Feita** (01/12/2026) |
| 6 | Macros, gatilhos e automações com funcionalidade (D-056); a decidir antes | A decidir |
| 7 | Anexos e e-mail (Etapa 4), com visualizador de imagem | A fazer |

## Fase 1 – o que mudou no código

- **Tokens** (`src/app/globals.css`, tabela em `04_identidade_visual.md`): `borda-forte` em campos e botões
  secundários (substituiu `border-borda` em 37 pontos), anel de foco com halo, `erro-texto`, `urgente-fundo`, selos
  `st-*`, `hover-linha`.
- **Estrutura**: a barra lateral só aparece na lista de tickets (`MarcaPaginaLista` + `group-has` no CSS, sem
  `usePathname`, que travaria a pré-renderização); ticket, Início, Dashboard e Configurações usam a largura toda, só
  com a faixa de abas. Início e menu da pessoa (`MenuPessoa`) ficam à direita da faixa.
- **Ticket**: bloco Atendimento com Fila editável, Agente (só os da fila, "Sem agente", botão Atribuir para mim),
  Serviço e Urgência; sem Status/encaminhamento, tags e observadores na tela (dados mantidos). "Outros tickets"
  continua no ticket até a fase 5. Cancelar ticket fica como controle recolhido.
- **Caixa de resposta**: balão que abre só ao clicar, cresce com o conteúdo e se recolhe depois de enviar. Botão
  Macros desabilitado.
- **Origem por mensagem**: coluna `interacao.origem` (migração `20261130160000_origem_da_interacao`), gravada ao
  criar a interação; `rotuloDoCanal` em `regras.ts`; mostrada em cada mensagem ("via Sistema" / "via E-mail").
- **Esqueletos**: itens Macros, Gatilhos e Automações no menu de Configurações, telas "em breve" (permissão
  `catalogo.gerenciar`) e tela Configurações (hub com as opções do sistema).
- **Regra de atribuir**: "Atribuir para mim" segue a regra de assumir já existente; não exige fazer parte da fila.

## Fase 2 – o que mudou no código

- **Bloco DB:/Nº:** em `tickets/[numero]/page.tsx`, entre Solicitante e Atendimento, com `BotaoCopiar`
  (`componentes/atendimento/BotaoCopiar.tsx`: só o ícone, vira "confirmar" por 1,8 s, texto para leitor de tela).
  Ícones novos `copiar` e `confirmar`. Valor vem de `organizacao.bancoDados` (e `bancoDados2` se preenchido),
  selecionados só em `obterChamadoParaAgente`; sem valor mostra "não informado".
- **Tela da empresa:** aba Conciliador, rótulo "DB: banco de dados do cliente (só o nome, nunca a senha)", exemplo
  `cont_alfa`, máximo 200 caracteres. Sem validação de padrão (valores do Movidesk têm outros formatos).
- **Tags e observadores:** `acoes.ts` não lê mais os dois; `leitura.ts` não os carrega; `cliente.ts` e a página do
  portal não trazem tags; formulário de novo ticket sem tags; editor de visões sem "Tags" na lista de condições.
  O serviço (`servico.ts`) mantém os parâmetros e os dados ficam no banco.
- **Ainda não feito (fase 3):** observadores continuam vendo o chamado no portal até virarem solicitantes.

## Fase 3 – o que mudou no código (D-067)

- **Banco:** tabela `chamado_solicitante` (chamado + pessoa; migração `20261201120000_solicitantes_adicionais`). O
  principal segue em `chamado.solicitanteId`. `chamado_observador` ficou como tabela **legada, sem uso**.
- **Regra única** em `src/modulos/chamados/solicitantes.ts`: quem pode entrar (cliente da empresa do chamado; agente só
  em chamado interno; sem bloqueio nem acesso pendente; não excluído), máximo de 20, lista de candidatos para a tela.
- **Serviço** (`servico.ts`): `adicionarSolicitante` e `removerSolicitante` (permissão `chamados.editar`, versão,
  chamado aberto, evento no histórico); `abrirChamado` aceita `solicitantesAdicionaisIds`; `alterarDados` não mexe mais
  em observadores.
- **Portal** (`cliente.ts`): `PapelDoCliente` = `SOLICITANTE` (principal ou adicional) ou `GESTOR`; lista, Início e
  "aguardando minha aprovação" contam os dois; aprovar e recusar a solução valem para qualquer solicitante; a mensagem
  de erro do gestor é "Só os solicitantes do chamado podem aprovar ou recusar a solução."
- **Tela do ticket:** bloco Solicitante com "Outros solicitantes" (lista, Remover, seletor Adicionar). Eventos
  `SOLICITANTE_ADICIONADO`/`SOLICITANTE_REMOVIDO` aparecem só na conversa do agente.
- **Lista:** filtro por solicitante e busca consideram principal e adicionais.
- **Migração dos observadores:** só cliente da empresa do chamado público vira adicional; agente e cliente de fora não
  (D-053); os registros antigos ficam guardados. Banco local: 1 observador (agente), nada convertido.
- **Para a Etapa 4 (e-mail):** todos os solicitantes recebem os avisos; observador não existe mais.

## Visual do desenho, menu e perfil (D-068, D-069) – 01/12/2026

O usuário comparou o app com o desenho e pediu o mesmo visual; depois pediu o perfil só no canto superior direito, a
barra lateral também no Início e as opções de Configurações só dentro da tela Configurações. O que mudou:

- **Base:** texto de 14 px na área de atendimento; tokens novos (`barra-texto`, `barra-suave`, `destaque-hover`,
  `nota-texto`, `bolha-agente`, sombra de cartão) em `globals.css` e na identidade visual.
- **Barra lateral** (`BarraLateral.tsx`, `MenuNavegacao.tsx`, `RodapeBarra.tsx`): índigo, grupos com título (Atendimento:
  Início, Tickets, Dashboard, Portal do cliente; Sistema: Configurações), ícone em cada item, marca verde no item ativo,
  rolagem fina só na lista e botão Recolher menu no rodapé. **Presente em todas as páginas, menos na tela do ticket**
  (a página põe `MarcaSemBarra`; o CSS esconde a barra, sem ler o endereço no navegador). Sem opções de configuração
  nem pessoa no menu; o cartão Configurações do Início virou atalho.
- **Faixa de abas** (`AbasAtendimento.tsx`): branca, aba ativa com linha superior, Início e a pessoa no canto direito. (O botão
  claro/escuro, `AlternarTema`, saiu com a D-083.)
- **Perfil** (`app/atendimento/perfil/`): o círculo (foto ou iniciais) e o primeiro nome no canto superior direito
  abrem a aba Perfil: foto (trocar e remover; o navegador corta em 256 px antes de enviar), dados do cadastro em leitura
  (o cartão Aparência, com automático/claro/escuro, saiu com a D-083), perfil de acesso, equipes e Sair. Foto na tabela `foto_pessoa` (migração
  `20261201160000_foto_da_pessoa`: até 300 KB, JPEG, PNG ou WebP; banco e servidor conferem; rota
  `/atendimento/perfil/foto/[id]` só para agentes, com `nosniff`; cada pessoa só mexe na própria).
  **Menu da pessoa (D-076, 02/12/2026):** o círculo agora abre um menu suspenso (`MenuPessoa.tsx`, `MenuSuspensoPessoa.tsx`)
  com nome, perfil de acesso e e-mail, o seletor de **fila atual** (o mesmo `SeletorFilaLista`, que continua também na
  lista), **Meu perfil** (a aba acima) e **Sair** (o item de alternar tema saiu com a D-083): o que ficava no rodapé da barra lateral antes da D-069.
  Fecha ao clicar fora, com Esc e ao escolher um link. Tela `menu-pessoa` no teste de telas (`testes/telas/telas.json`).
  **Meus dados (D-077, 02/12/2026):** a aba Perfil ganhou o cartão Meus dados (`componentes/MeusDados.tsx`, regras em
  `modulos/acesso/meus-dados.ts` e `dados-google.ts`): nome, e-mail de login e senha; o mesmo formulário está no portal em
  `/portal/meus-dados`. O cartão de leitura virou "Cadastro" (cargo, telefone, data).
- **Lista de tickets** (`tickets/page.tsx`, `TabelaTickets.tsx`, `SeletorFilaLista.tsx`): título e subtítulo, busca com
  ícone, seletor de fila no cabeçalho, botão verde Novo ticket, visões em pílulas com contador, cartão com tabela no
  formato do desenho (status com ponto, agente com iniciais, empresa e solicitante embaixo do assunto, larguras fixas,
  faixa vermelha nos urgentes). Visões de fábrica com as colunas Nº, Assunto, Status, Agente e a data da visão (migração
  `20261201150000_visoes_de_fabrica_no_formato_do_desenho`).
- **Ticket** (`LinhaDoTempo.tsx`, `page.tsx`): conversa em balões com iniciais (cliente à esquerda, equipe à direita em
  lilás, ação interna amarela, mudanças em pílula tracejada); bloco Solicitante com círculo de iniciais.
- **Ainda não existem, por falta da função** (fase 4 e seguintes): Agendamentos, sino de notificações e os botões Filtros,
  Colunas e Exportar CSV da barra de ferramentas (no lugar, Personalizar visão; exportar continua na barra de lote).
- O canvas de Design, que ficou para trás nessas duas mudanças (barra sem as opções de Configurações e sem a pessoa, e a aba
  Perfil), foi atualizado em 01/12/2026 (seção abaixo).

## Fase 4 – retorno agendado (D-054, D-070) – 01/12/2026

Respostas do usuário: o agendamento só acaba quando o agente o retira (responder o cliente não mexe); a fila Agendamentos mostra só
os tickets do próprio agente.

- **Banco:** `chamado.agendadoPara` (instante, UTC) e índice por agente; migração `20261201170000_agendamento_de_retorno`, que também
  cria a visão de fábrica Agendamentos nos bancos existentes (a inicialização cria em banco novo).
- **Regras puras** (`agendamento.ts`): horário de Brasília ↔ campo da tela, nível (futuro, hoje, agora até 15 min depois, atrasado),
  texto (`Agora · 14:30`, `Atrasado · 12:30`, `Hoje, 17:30`, `Amanhã, 09:00`, `Qua 02/12, 14:00`), limites (sem passado, até 1 ano).
- **Serviço** (`servico.ts › agendarRetorno`): `chamados.editar` e `chamados.ver_todos`, ticket aberto e com agente, versão, eventos
  `AGENDAMENTO_DEFINIDO` e `AGENDAMENTO_REMOVIDO` (só no histórico do agente). O agendamento sai ao resolver, fechar ou cancelar
  (`efeitosDoStatus` e `eventoDeStatus`) e ao encaminhar só para a fila (sem agente); encaminhar para outra pessoa mantém.
- **Tela do ticket:** no bloco Atendimento, data e hora, Agendar ou Trocar horário, Retirar o agendamento (desabilitado sem agente).
- **Lista:** coluna Agendamento (`componentes/chamados/Agendamento.tsx`, ponto e texto na cor do nível; atrasado pulsa), condição
  de filtro nova `agendado` (editor de visões) e visão de fábrica Agendamentos (agente = eu, abertos, do mais próximo ao mais distante).
- **Menu e sino:** item Agendamentos com contador (o menu aceita endereço com parâmetro, para diferenciar visões) e sino no canto
  superior direito (`SinoAgendamentos`): atrasados e retornos até o fim de amanhã do próprio agente, ponto vermelho para os que
  chegaram na hora; rota `/atendimento/agendamentos/avisos` consultada a cada minuto. Sem tarefa em segundo plano: calculado ao ler.
- **Correção:** a marca `MarcaSemBarra` só vale enquanto a página do ticket está à vista (o Next guarda a anterior escondida), senão o
  Início ficava sem barra lateral depois de abrir um ticket; o ícone de Início saiu do canto superior direito.
- **Para a Etapa 4:** aviso por e-mail do retorno agendado ao agente responsável.

## Fase 5 – tickets nas telas da pessoa e da empresa (D-061, D-073) – 01/12/2026

- **Telas** (`organizacoes/[id]` e `pessoas/[id]`): duas abas por link, **Cadastro** (o que já havia, continua a padrão) e **Tickets**
  (`?aba=tickets`, com a contagem de Todos no rótulo); na ficha de agente, também **Atendimentos** (`?aba=atendimentos`, tickets em que
  ele é o responsável, D-110). Só aparece para quem tem `chamados.ver_todos`. Componentes novos:
  `AbasDaFicha` e `TicketsDaFicha` (filtro Todos, Abertos e Concluídos por link, `?filtro=`, cada um com a contagem; tabela com Nº,
  Assunto, Solicitante (empresa) ou Empresa (pessoa), Status, Agente e Atualizado; urgente aberto em vermelho como na lista;
  25 por página com a `Paginacao` de sempre; no celular a tabela rola de lado).
- **Leitura** (`modulos/chamados/ficha.ts`, regras puras em `ficha-regras.ts`): `ticketsDaPessoa`, `ticketsDaEmpresa` e as
  contagens. **Pessoa** = solicitante principal ou adicional (D-058, D-067). **Empresa** = tickets da empresa. **Concluídos** =
  resolvido, fechado e cancelado. Mais recentemente atualizado primeiro; página fora do limite cai na última. Toda leitura confere
  `chamados.ver_todos` (mesma regra da lista e do ticket, D-038); agente sem a permissão, bloqueado ou cliente é recusado.
- **Tela do ticket:** o bloco "Outros tickets abertos da empresa" saiu e `outrosChamadosDaEmpresa` foi removida; o nome da pessoa e o da
  empresa na trilha do ticket já levavam às telas (agora à ficha, e a aba Tickets está a um clique).
- **Desvio do desenho:** o canvas mostrava as duas colunas lado a lado; no código viraram abas (as telas já carregam os formulários
  de cadastro, que ficariam espremidos). O canvas foi atualizado para as abas.
- **Contagem por pessoa:** na aba Cadastro da empresa, cada pessoa que tem ticket mostra "N tickets" (principal ou adicional), com link
  para a aba Tickets dela (`contarTicketsPorPessoaDaEmpresa`).
- **Novo ticket com outros solicitantes** (lacuna da fase 3): depois de escolher solicitante e empresa, o formulário de novo ticket lista
  os clientes elegíveis da mesma empresa (sem bloqueio nem acesso pendente) em "Outros solicitantes (opcional)"; a ação envia
  `solicitanteAdicional` e o servidor confere de novo (`validarSolicitantesAdicionais`). Ticket interno não tem a lista.
- **Fora desta fase:** tickets em que o agente é o **responsável** não aparecem na ficha dele (só os que ele abriu ou em que é
  solicitante).

## Auditoria das fases 4 e 5 e da foto de perfil (D-074) – 01/12/2026

Revisão do **auditor** (somente leitura): sem achado crítico nem alto; 1 médio, 8 baixos e 3 informativos. O que mudou:

- **M1 (médio):** abrir ticket com solicitantes adicionais passou a exigir também `chamados.ver_todos` (antes bastava `chamados.editar`, e
  o cliente adicionado ganha acesso ao ticket no portal). A tela esconde a lista de quem não tem a permissão. Teste de regressão novo.
- **B1, B2, B3 (foto):** a rota só entrega foto de agente ativo (não excluído, bloqueado nem recusado) e excluir a pessoa apaga a foto;
  o servidor recusa imagem que declare mais de 1024 px de lado (lê só o cabeçalho de PNG, JPEG e WebP; cabeçalho ilegível não é
  recusado por isso); resposta com `Content-Security-Policy: default-src 'none'; sandbox`.
- **B8 (sino):** até 20 atrasados e até 20 próximos, para muitos atrasados não esconderem hoje e amanhã; o limite de amanhã passou a
  23:59:59,999.
- **B5:** o teste de proteção das rotas ignora comentários também em páginas e rotas.
- **B4 (migração `20261201170000`):** não editada (mudaria o checksum). **Reversão:** `DROP INDEX` do índice de `responsavelId` e
  `agendadoPara`; `ALTER TABLE chamado DROP COLUMN "agendadoPara"`; `DELETE FROM visao_chamados WHERE "chaveFabrica" = 'agendamentos'`.
  Se já existir uma visão com o nome "Agendamentos", a de fábrica não é criada (`ON CONFLICT DO NOTHING`) e o item de menu some:
  renomear a visão antiga antes de aplicar em outro ambiente. Novo teste compara a visão do banco com `VISOES_DE_FABRICA`.
- **B7:** na empresa, a lista de pessoas diz "N tickets nesta empresa" (a aba Tickets da pessoa mostra os de todas as empresas dela).
- **B6 resolvido (D-075):** não existe departamento no sistema; nada a incluir na ficha da empresa.
- **Sem mudança, aguardando o usuário:** **I1** qualquer agente com `chamados.editar` e `chamados.ver_todos` agenda, troca ou retira o
  retorno de ticket de outro agente (confere com a D-070): restringir ao responsável? Também ficaram: `versao` opcional no servidor (I2) e
  o portal ver o `atualizadoEm` mudar quando o agendamento muda (I3); testes das rotas `avisos` e `foto` por HTTP (B5).

## Início com métricas e cronômetro da fila N1 (D-080) – 02/12/2026

Pedido do usuário (conversa de layout): o seletor de Cargo no formato do menu do app (caixa com seta); Início sem os cartões Tickets e Configurações,
com Avisos, Links úteis e Base de conhecimento; métricas próprias no modelo do relatório de performance de exemplo, sem SLA; e a única indicação de
SLA no chamado novo da fila N1, com 7 minutos.

- **No canvas de Design:** o **Início** do agente ficou em duas colunas. À esquerda: **Fila Suporte – N1: primeira resposta** (cartões dos chamados
  esperando, cada um com cronômetro mm:ss, barra até 7:00, indicador **No prazo** ou **Fora do prazo** embaixo e o resumo das primeiras respostas de
  hoje), **Meu atendimento** (atendidos hoje, na semana e no mês, com quantos foram avaliados), **Satisfação dos clientes** (CSAT e NPS com meta,
  por dia, semana ou mês) e **Atendidos por dia** (10 dias úteis, linha da meta de 15). À direita: Avisos, Links úteis e Base de conhecimento.
  O botão "Simular resposta do agente" mostra o cronômetro parando. Os tempos do desenho são parados; no sistema o tempo corre.
- **Lista de tickets, visão Novos:** a última coluna vira "Na fila · meta de 7 min" com o mesmo cronômetro e indicador.
- **Para a conversa de código** (a confirmar antes, ver D-080): contagem em minutos corridos ou só em horário de atendimento; definição de atendido,
  avaliado, CSAT e NPS; metas editáveis; o painel da Base de conhecimento depende da Q-08. Campos existentes que servem de base:
  `novoNaFilaDesde`, `primeiraRespostaEm`, `avaliacaoNota`.

## Cargo, telas Login, Início e Cliente, barra sem Portal e logo maior (D-078) – 02/12/2026

Pedido do usuário (conversa de layout): tirar Portal do cliente da barra lateral, aumentar a logo, trocar Fila atual por **Cargo** no menu da pessoa
(com **Cliente** e **Cliente admin**) e criar as telas Login, Início e Cliente.

- **Já no código (só visual):** item Portal do cliente fora de `BarraLateral.tsx`; logo da barra de 30 para 48 px (símbolo de 44 px com a barra
  recolhida) em `LogoBarra.tsx`. Enquanto o seletor Cargo não existe, o administrador só chega ao portal pelo endereço `/portal`.
- **No canvas de Design** (mesmo link, ao fim da tela): **Login** (painel da marca com a logo grande, Entrar com Google, e-mail e senha, erro),
  **Início do agente** (como no código, com o menu da pessoa aberto mostrando o seletor **Cargo**: equipes e, em Ver como cliente, Cliente e
  Cliente admin) e **Cliente** e **Cliente admin** (portal na mesma casca do atendimento, sem Configurações: Início, lista com filtro Todos,
  Abertos e Concluídos, Abrir chamado, aviso de chamado resolvido e situações do portal; o admin vê a coluna Solicitante e só acompanha e
  responde). Todas em claro e escuro. Os outros artboards perderam o item Portal do cliente e ganharam a logo maior.
- **Para a conversa de código:** o seletor Cargo no menu da pessoa (hoje `MenuPessoa.tsx` com `SeletorFilaLista`), guardar o cargo escolhido no
  servidor, só mostrar as duas opções de cliente a quem tem `portal.usar_como_cliente`, a casca nova do portal (barra lateral e faixa
  superior no lugar do cabeçalho de hoje, `portal/layout.tsx`) e o Login no formato novo (`app/(publico)/entrar`).

## Só tema claro (D-083) – 02/12/2026

Pedido do usuário: retirar todo o modo escuro e toda a sua configuração, para o sistema ficar mais fácil e leve de mexer.

- **Saíram do código:** `AlternarTema.tsx`, `EscolherTema.tsx` (cartão Aparência do Perfil), o script de tema no `<head>` do
  `layout.tsx` (e o `suppressHydrationWarning`), a escolha guardada no navegador (`tema-escolhido`) e o atributo `data-tema`, os ícones
  `lua` e `sol` e o logo para fundo escuro (`Logo.tsx` só tem o índigo e verde). `globals.css` tem um valor por token, sem `light-dark()`
  nem `prefers-color-scheme`, e `color-scheme: light`.
- **Teste de cores** reescrito para o claro (ver "Testes"). **Teste de telas** (`npm run telas`): uma foto por tela, sem `--tema`, sem a
  checagem de roxo; reprova se o fundo não estiver claro.
- **Documentação:** tabela de tokens de `04_identidade_visual.md` com uma coluna de valor; a prévia `referencias/marca/previa_paleta.html` sem
  o painel escuro. O canvas de Design perde as telas escuras e os controles de tema (ver `02_estado_atual.md`).
- O histórico abaixo (D-071) fica como registro do que existiu.

## Tema escuro em grafite, canvas de Design e teste de telas (D-071, D-072) – 01/12/2026 (histórico, tema escuro retirado pela D-083)

Pedido do usuário: reformular o Design para o que está no código, ajustar o sistema de teste de telas e trocar o roxo do tema
escuro, que cansava a vista no uso prolongado.

- **Paleta escura** (`globals.css`, tabela de `04_identidade_visual.md`, prévia em `referencias/marca/previa_paleta.html`): grafite
  neutro no lugar do roxo; marca e tema claro intactos. Pares conferidos em teste (`identidade-visual.test.ts`: 87 casos).
- **Contraste achado e corrigido nas telas:** número branco no selo vermelho do cartão Urgentes e botão Confirmar recusa das aprovações
  (`text-erro-texto`, D-063), contagem na pílula ativa da lista (branco com texto `primaria`), selo "visão de cliente" do portal
  (par `nota-fundo` e `nota-texto`).
- **Canvas de Design** (mesmo link, versão nova): paleta escura nova em todas as telas e na folha de cores (agora com seis ajustes);
  barra lateral com Atendimento (Início, Tickets, Agendamentos, Dashboard, Portal do cliente) e Sistema (Configurações), igual
  ao código, também em Configurações, Macros, Gatilhos, Pessoa e Empresa; pessoa e sino no canto superior direito, sem o ícone
  de Início; **artboard Perfil novo** (claro e escuro); lista com as nove visões de fábrica na ordem do código, "Novo ticket",
  barra "Urgentes sempre primeiro · Personalizar visão" e a última coluna conforme a visão (Criado em, Atualizado em, Aguardando
  desde, Resolvido em, Fechado em, Agendamento). Nota no canvas com a data da atualização.
- **Teste de telas** (`testes/telas/`, `npm run telas` em `aplicacao/`): ver `testes/telas/LEIA-ME.md`.

## Testes

- Fase 5: `ficha-regras.test.ts` (filtro da URL, abertos e concluídos dividem os seis status) e `ficha.integracao.test.ts` (contagem e
  lista por filtro, contagem por pessoa da empresa, solicitante adicional, isolamento entre empresas e pessoas, vazio, paginação e página fora do limite, agente
  sem `chamados.ver_todos`, cliente e agente bloqueado recusados). Teste de telas: `pessoa`, `pessoa-tickets`, `empresa`,
  `empresa-tickets` e o ticket sem o texto "Outros tickets".
- `identidade-visual.test.ts` (D-083, só o tema claro: 44 casos): contraste dos pares de tokens, nada de `light-dark`, `data-tema` ou
  `prefers-color-scheme` no CSS, marca índigo e verde e tabela da documentação igual ao CSS.
- `regras.test.ts`: `rotuloDoCanal`. `servico.integracao.test.ts`: canal gravado na resposta e na nota.
- `portal.integracao.test.ts` (fase 2): o agente lê DB e DB 2 da empresa; a leitura do agente não traz tags nem
  observadores (os dados seguem gravados); o cliente (solicitante, observador, gestor) não recebe DB nem tags; empresa
  sem DB devolve vazio.
- Verificação: typecheck, lint, `next build`, testes unitários e de integração. **Não conferido visualmente** na
  interface autenticada (ver estado atual).

- Fase 4: `agendamento.test.ts` (horário de Brasília, níveis, textos, limites), `agendamento.integracao.test.ts` (agendar, trocar e
  retirar com eventos, recusas, o que acaba o agendamento, sino, fila Agendamentos e o cliente sem ver nada).
- Foto de perfil: `foto-regras.test.ts` (tipo pelos bytes, GIF, SVG, WAV, tamanho) e `foto.integracao.test.ts` (salvar, trocar,
  isolamento entre pessoas, recusas e as regras do próprio banco).
- Fase 3: `portal.integracao.test.ts` ganhou o bloco "solicitantes adicionais" (adicionar e remover com evento, quem é
  recusado, permissão, versão, chamado encerrado, limite de 20, chamado interno, candidatos, busca e a própria migração
  rodada sobre dados de teste); os testes de aprovar, recusar, lista, Início e M1 foram reescritos para o novo modelo.

## Para aplicar em outro ambiente

`npm run banco:aplicar` (migrações da origem da interação, dos solicitantes adicionais, das colunas das visões de fábrica e da
foto de perfil).

## Início e Cargo no código (D-085) – 02/12/2026

- **Início:** `app/atendimento/page.tsx` com Meu atendimento, Fila Suporte – N1, Avisos e Links úteis. Regras puras em `modulos/inicio/metricas-regras.ts` (minutos corridos, períodos em Brasília, CSAT = % de notas 7 a 10, NPS = % de 9 e 10 menos % de 0 a 6, metas 15/95/85 e 7 min fixas em código); consultas em `metricas.ts`. Atendido = chamado distinto com resposta pública da pessoa no período.
- **Cargo:** o seletor do menu da pessoa usa `acaoEscolherFila`; o valor `CARGO_CLIENTE` leva a `/portal` e o servidor exige `portal.usar_como_cliente`. A lista de tickets mantém o seletor Fila atual.
- **Pendente:** Cliente admin, cronômetro na visão Novos, Base de conhecimento (Q-08), metas editáveis em Configurações.

## Casca nova do portal (D-086) – 02/12/2026

- `app/portal/layout.tsx` usa `EstruturaAtendimento` e `LogoBarra href="/portal"`; `componentes/portal/MenuPortal.tsx` virou o menu da barra (grupo Portal) e `BotaoMenuPortal.tsx` abre a gaveta no celular. O cabeçalho com abas horizontais saiu.
- Segue pendente o Cliente admin (D-078).

## Cliente admin sai do Cargo; gestor alterna a visão (D-087) – 02/12/2026

- O cargo Cliente admin existia só no desenho e no teste do usuário; saiu do Cargo (que fica com as filas e Cliente). No canvas a tela virou **Cliente gestor**.
- Gestor de empresa (perfil com escopo ORGANIZACAO e vínculo de gestor) escolhe na faixa do portal **Ver como gestor** ou **Ver como solicitante** (`SeletorVisaoPortal.tsx`, `acaoEscolherVisaoPortal`, `escolherVisaoDoPortal` em `cliente.ts`). Como solicitante, `pessoaDoPortal` devolve `empresasGestor` vazio: lista, Início e posse passam a mostrar só os chamados próprios.

## Cargo sem Ver como cliente (D-088) – 02/12/2026

- `MenuPessoa.tsx` e `SeletorFilaLista.tsx` perderam `opcoesCliente`; `acaoEscolherFila` só escolhe fila. Substitui a opção Cliente da D-085.

## Portal igual ao desenho e chamados de teste (D-089) – 02/12/2026

- Início do portal, barra e faixa superior conforme `Cliente.dc.html`. Meus chamados (`/portal/chamados`) continua com busca e paginação.
- Chamados de teste para um cliente: `npm run banco:teste-portal -- --gravar --cliente=<e-mail>` (cliente ativo com empresa; tag `teste-portal`; não repete para a mesma pessoa).

## Visões Cliente e Cliente admin no menu do portal (D-090) – 02/12/2026

- `SeletorVisaoPortal` fica no menu da pessoa (`app/portal/layout.tsx`), com Cliente e Cliente admin; mesma regra da D-087.

## Filtros, abas e Minha empresa no portal (D-091, D-092) – 02/12/2026

- Início filtra por Todos, Abertos, Respondidos, A avaliar e Finalizados (`painelInicioDoCliente`). Abas do portal: `AbasPortal`, `abas-portal.ts` (rotas Início, Meus chamados, Abrir chamado, Meus dados, Empresa, Pessoas).
- Grupo Minha empresa no menu (`MenuPortal`, prop `gestor`) só quando a pessoa é gestora na visão Cliente admin. Páginas `app/portal/empresa` e `app/portal/pessoas`; ações em `app/portal/empresa/acoes.ts`; formulários em `componentes/portal/FormulariosEmpresa.tsx`.
- Regras no servidor em `modulos/portal/empresa-gestor.ts`: empresa vem do vínculo de gestor; edita só contato e endereço; funcionário Cliente comum, SEM_ACESSO, ativa pelo Google; não remove a si mesmo nem outro gestor.

## Login igual ao desenho – 03/12/2026

- `app/(publico)/entrar/page.tsx` e `FormularioEntrar.tsx` seguem `Login.dc.html`: logo do Google em `public/marca/google.svg` (cores da marca Google, fora dos tokens por ser logo de terceiro), campos e botões de 48px, erro com ícone `urgente`, quebra do painel em 900px.

## Início do agente igual ao desenho (D-093) – 03/12/2026

- `app/atendimento/page.tsx`: painéis Fila Suporte – N1 (`CartaoCronometroN1` em `componentes/inicio/CronometroN1.tsx`, `painelN1(agora, 3, true)`), Meu atendimento, Satisfação (`?periodo=dia|semana|mes`, padrão semana), Atendidos por dia (mês inteiro); coluna de 360px com Avisos e Links úteis (quebra em 1100px).
- `metricasDaPessoa` ganhou `satisfacao.{dia,semana,mes}` e a série do mês inteiro com `futuro`; `METAS.atendidosPorDia` = 20. Ícone `relogio` novo.

## Abas do atendimento que encolhem (D-098) – 03/12/2026

- `componentes/atendimento/AbasAtendimento.tsx`: aba de ticket `@container ... min-w-[5.5rem] flex-[0_1_15rem]`; o link é `min-w-0 flex-1`, o número e o X são `shrink-0`, e o assunto é `hidden truncate @[8.5rem]:block`. A aba geral e o + seguem `shrink-0`; a `nav` continua com `overflow-x-auto` para quando todas chegam no mínimo.

## Outros solicitantes com botão + (D-114) – 04/12/2026

- `FormSolicitantes` (`app/atendimento/tickets/[numero]/FormulariosLaterais.tsx`): título com botão + (ícone `mais`) e a lista dos acrescentados com Remover. `JanelaSolicitante` é um `dialog` com `showModal()` (mesmo visual da janela Criar novo): select das pessoas da empresa e Adicionar, ou o aviso de que a empresa não tem outro cliente; fecha quando a ação devolve `ok`.

## Justificativa fora da tela do ticket (D-116) – 04/12/2026

- `FormDados` (`FormulariosLaterais.tsx`) não tem mais o `textarea` da justificativa, e `acaoAlterarDados` (`tickets/acoes.ts`) não envia o campo (`undefined` = não altera). A leitura (ticket sem edição, portal) continua mostrando a que já existir.

## Sem Cancelar ticket (D-117) – 04/12/2026

- Saíram `FormCancelar` (`FormulariosLaterais.tsx`), `acaoAlterarStatus` (`tickets/acoes.ts`), a opção Cancelado e o campo de motivo da `BarraLote.tsx`, o selo `CANCELADO` (`Selos.tsx`) e o filtro `cancelados` do portal. Rótulos de eventos antigos: `ROTULO_STATUS_HISTORICO` e `ROTULO_STATUS_PORTAL_HISTORICO` (`regras.ts`).

## Tela do ticket mais limpa (D-126) – 04/12/2026

- `tickets/[numero]/page.tsx`: linha com duas colunas desde o topo; à direita, `header` (título, selos, Opções, marcadores interno/aguardando/novo) e a conversa; à esquerda, blocos Empresa, Solicitante, DB/Nº, Atendimento (com "Aberto em" e "Aberto por · via canal"), `lg:w-80`, títulos 11px e itens 13px. O contêiner usa `[zoom:0.9]`. `TrilhaDoTicket` só nas páginas de empresa e pessoa do ticket.
- `layout.tsx` do atendimento: com `data-sem-barra`, `pt-2`/`pb-3` na área de conteúdo.
- `FiltroConversa.tsx`: só o histórico (`[data-tipo=evento]`) liga e desliga, pelo botão de olho (`olho`/`olhoRiscado`, ícones novos) em `absolute right-14 top-3`; área de rolagem com `pt-14 pb-24`. A preferência antiga só aproveita `historico`.
- `CaixaResposta.tsx`: pílula `lg:absolute lg:bottom-4 lg:right-6` (sem faixa); editor `max-lg:max-h-[max(8rem,calc(85dvh-15rem))]` (no computador sem limite, D-133).
- `LinhaDoTempo.tsx`: `BALAO` com `flex-1` (largura toda); o primeiro balão não mostra data, canal nem "registrado por".
- `EditarTitulo.tsx`: título com botão lápis (ícone `lapis`, novo); editando, campo + Salvar/Cancelar (Enter/Esc) que envia `assunto` e `versao` para `acaoAlterarDados`. `FormDados` não tem mais o campo Assunto; `acaoAlterarDados` manda `assunto` só se ele vier no formulário.
- Coluna: o cartão Solicitante traz a empresa e a classificação (link para a ficha da empresa do ticket); no bloco Atendimento, `FormDados` (ou a leitura) vem antes de `FormAtendimento`.
- `ConversaExpansivel.tsx`: posições e empurrões divididos por `currentCSSZoom` para a animação acertar com o zoom.

## Serviço numa janela (D-128) – 04/12/2026

- `componentes/chamados/SeletorServico.tsx`: botão com o caminho escolhido (ou "A definir") e `dialog` com `showModal()`: busca (`type=search`, Enter escolhe o primeiro achado), grupos com setinha (`aria-expanded`), serviços com a orientação embaixo; clicar escolhe e fecha; `enviarAoEscolher` envia o formulário (salva ao mudar). O grupo do serviço atual já abre.
- `componentes/chamados/arvore-servicos.ts`: `agruparServicos` (grupo = caminho até o pai) e `filtrarServicos` (sem acento; grupo achado mostra todos os serviços). Orientação dos grupos vem de `catalogoParaFormulario().orientacaoDosGrupos`.
- Usado em `FormDados` (fieldset com `min-w-0` para o nome longo não esticar a coluna) e no `FormularioAbertura` do portal. A lista flutuante voltou a ser a de antes (sem ramos).
- Configuração de serviços sem o campo Equipe responsável (D-127). `SeletorFilaAgente`: fila só com o nome.

## Caixa de resposta até o topo (D-133) – 04/12/2026

- `CaixaResposta.tsx`: a seção aberta é coluna flex `min-h-0` (encolhe dentro de `ConversaExpansivel`); cabeçalho, aviso e barra de ferramentas `shrink-0`; formulário, moldura do editor e `EditorContent` em `flex min-h-0 flex-col`; o ProseMirror rola (`overflow-y-auto`) e só tem teto no celular.
- `FiltroConversa.tsx`: a área de rolagem tem `min-h-16` (sobra a faixa dos botões do topo) e, com a caixa aberta (`[&:has(~section)]`), folga de baixo `pb-4` em vez de `pb-24`.
- Conferido com 60 linhas a 1400 e 1100 px de largura: a caixa vai até logo abaixo dos botões e a barra de formatação fica à vista.
