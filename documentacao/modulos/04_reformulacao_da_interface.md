# Módulo 04 – Reformulação da interface do atendimento e urgência simplificada

**Situação:** fases A a E **implementadas** em 24/11/2026 (decisões D-050, D-051 e D-052); fase F (anexos) junto
com a Etapa 4. Pedido do usuário em 24/11/2026; respostas na seção 7.

Referência de layout: a tela de ticket do Movidesk, que é a ferramenta usada hoje (seção 6). A ideia é manter a
disposição a que a equipe já está acostumada e corrigir o que incomoda.

## 1. O que foi pedido

| # | Pedido | Onde |
| --- | --- | --- |
| 1 | Urgência com só dois níveis: **Normal** e **Urgente** | Banco, regras, telas |
| 2 | Chamado urgente marcado em **vermelho**; **sem coluna de urgência** na lista | Lista de tickets |
| 3 | Quem marca um chamado como urgente (pedido inicial: "só o N1"; resposta 7.2: **todos os agentes**) | Regra no servidor |
| 4 | Coluna **Agente** na lista: mostra se o chamado já foi assumido e por quem | Lista de tickets |
| 5 | **Abas** no topo, como no Movidesk: cada ticket aberto vira uma aba | Layout do atendimento |
| 6 | **Página inicial** com atalhos: Tickets, Configurações, Dashboard, Avisos e Links úteis | `/atendimento` |
| 7 | Página de chamados **larga**, usando o máximo da tela | Lista e tela do ticket |
| 8 | **Barra lateral recolhível** (só ícones ↔ ícones e nomes) | Layout do atendimento |
| 9 | Caixa de resposta **fixa no rodapé** da tela do ticket, com formatação de texto e anexos | Tela do ticket |

## 2. Urgência: Normal e Urgente (D-050)

- O enum `UrgenciaChamado` passa a ter só `NORMAL` e `URGENTE`. O padrão é `NORMAL`.
- **Migração dos chamados existentes:** `URGENTE` e `ALTA` viram `URGENTE`; `MEDIA` e `BAIXA` viram `NORMAL`
  (resposta 7.1). As visões salvas perdem a coluna "urgencia" e os filtros por urgência passam aos valores novos
  (migração `20261124200000_urgencia_normal_urgente`). A importação do Movidesk segue a mesma regra.
- **Quem marca:** **qualquer agente** com `chamados.editar` (resposta 7.2: "todos os agentes"), no campo Urgência
  dos dados do ticket ou na abertura. Sem permissão nova.
- **Abertura:** o cliente, no portal, não escolhe urgência: todo chamado entra como Normal, mesmo que o pedido traga
  outro valor (o servidor ignora).
- **Marcação visual:** na lista, a linha do chamado urgente ganha uma faixa vermelha à esquerda, fundo levemente
  avermelhado e o número em vermelho, com o texto "(urgente)" para leitor de tela; na tela do ticket, selo "Urgente"
  e borda vermelha na conversa. A cor vem de um token (`erro`), nunca de hex solto. A coluna
  "Urgência" sai da lista e das visões salvas (Etapa 2).
- **Ordenação:** urgentes primeiro em qualquer visão e qualquer ordenação escolhida (resposta 7.3); a ordem
  escolhida vale dentro de cada grupo.
- **Linha do tempo:** marcar e desmarcar como urgente gera evento com autor e data (eventos antigos com Alta, Média
  ou Baixa continuam legíveis).
- **Portal:** o cliente não vê a urgência.
- **Reversão da migração** (auditoria, B2). A migração junta quatro níveis em dois, e o caminho de volta tem limites:
  - **Antes de aplicar em produção:** guardar uma cópia das tabelas `chamado` (id, urgencia) e `visao_chamados`
    (`pg_dump -t`). A volta exata é restaurar essa cópia.
  - **Sem a cópia:** recriar o enum com os 4 valores (`ALTER TYPE ... ADD VALUE 'ALTA'` etc.). O nível original de
    cada chamado se reconstrói pelos eventos: o `depois.urgencia` do último `URGENCIA_ALTERADA` ou, se não houver
    nenhum, a urgência do `CHAMADO_ABERTO`. Os dois guardam o valor antigo no JSON.
  - **Visões salvas:** a coluna "urgencia" e a ordenação por ela não voltam sozinhas. Readicionar pela tela de
    visões.

## 3. Lista de tickets

- **Largura total:** a lista deixa de ter a largura máxima atual (`max-w-*`) e ocupa a área toda ao lado da barra
  lateral, com margem lateral pequena.
- **Coluna Agente:** a antiga coluna "Responsável" passa a se chamar "Agente". Sem responsável, mostra "Não
  assumido" em cinza. O filtro das visões ("Agente" = "Não assumido") e a visão de fábrica **Não assumidos** usam
  esse estado. A coluna pode ser ordenada.
- **Sem coluna de urgência:** a urgência aparece pela cor da linha (seção 2).
- **Colunas:** cada visão continua escolhendo as suas (Configurações › Visões de tickets). Visões de fábrica novas:
  **Urgentes** (fila atual, abertos, urgentes) e **Não assumidos** (fila atual, abertos, sem agente).

## 4. Estrutura do atendimento

### 4.1 Barra lateral recolhível

- Dois estados: **expandida** (ícone e nome) e **recolhida** (só ícone, com o nome em dica ao passar o mouse).
  Recolhida, os grupos Tickets e Configurações viram ícones que expandem a barra e abrem o grupo; embaixo ficam as
  iniciais da pessoa e "Sair".
- Um botão no rodapé da barra ("Recolher") alterna os estados. A escolha fica no navegador (`localStorage`, com
  try/catch); sem ela, a barra começa expandida.
- No celular, a barra vira gaveta aberta pelo botão de menu (à esquerda das abas); escolher um link fecha a gaveta.
- Código: `EstruturaAtendimento.tsx`, `MenuNavegacao.tsx`, `LogoBarra.tsx`, ícones em `componentes/Icones.tsx`.

### 4.2 Abas no topo

- Uma faixa de abas no topo do atendimento, como no Movidesk. A primeira aba é fixa e mostra a última página geral
  (Início, Tickets, Dashboard ou Configurações, conforme onde a pessoa estava); cada ticket aberto vira uma aba com o
  número e o começo do assunto ("#123 - Falha na…").
- Clicar numa aba troca de ticket sem perder as outras; o "×" fecha a aba; o "+" abre um novo ticket.
- Listas e configurações abrem na aba atual; só tickets geram aba nova.
- As abas abertas ficam guardadas no navegador da pessoa (`localStorage`), para voltar a elas depois de recarregar.
  Não vão para o banco nesta fase.
- Limite de 10 abas: a 11ª fecha a mais antiga que não estiver fixada.
- Técnica: as abas são links do Next.js (cada aba é uma URL). Não há várias páginas montadas ao mesmo tempo, então a
  memória e o rascunho de cada ticket ficam no navegador (seção 5.2). Lógica pura em `componentes/atendimento/abas.ts`
  (testada em `abas.test.ts`); faixa em `AbasAtendimento.tsx`.

### 4.3 Página inicial (`/atendimento`)

Cartões de atalho em grade:

| Cartão | Conteúdo |
| --- | --- |
| **Tickets** | Contadores das visões principais (Meus abertos, Não assumidos, Urgentes, Aguardando cliente); clique abre a lista filtrada |
| **Dashboard** | Atalho; os indicadores ainda serão definidos (pendência antiga) |
| **Configurações** | Atalho, só para quem tem permissão |
| **Avisos** | Recados da equipe, cadastrados por Administradores (título, texto, validade) |
| **Links úteis** | Lista de links cadastrados por Administradores (nome, endereço, descrição) |

Avisos e Links úteis são cadastros novos: tabelas `aviso` e `link_util`, a permissão `avisos.gerenciar` (fábrica:
Administradores) e a tela **Configurações › Avisos e links úteis** (`/atendimento/configuracoes/avisos`). Qualquer
agente ativo lê; cliente não. Aviso: título (3 a 120), texto (até 2000), "vale até" opcional (não antes de hoje;
some no dia seguinte, fuso de Brasília). Link: nome, endereço só http/https, descrição opcional e ordem (0 a 999).
Cadastra e exclui (sem edição nesta fase). Regras em `src/modulos/inicio/servico.ts`.

## 5. Tela do ticket

### 5.1 Disposição (baseada no Movidesk)

- **Cabeçalho:** empresa → solicitante → número, como links; à direita, selo de urgência, status e "Atribuir para
  mim" (assumir). O menu "Opções" do Movidesk fica para depois.
- **Coluna esquerda (dados do ticket):** blocos Solicitante, Atendimento (fila, agente, serviço, origem, datas),
  Dados do ticket (serviço, urgência, assunto, tags, observadores, campos adicionais), Status, Encaminhar, Avaliação
  do cliente e Outros tickets da empresa. Essa coluna rola separada da conversa (tela larga).
- **Coluna direita (conversa):** assunto e "aberto por … em …"; filtros de exibição (públicas, internas, histórico de
  alterações); a linha do tempo.
- Largura total da tela, como a lista.

### 5.2 Diferença em relação ao Movidesk: caixa de resposta no rodapé

- No Movidesk, a caixa fica no alto e a conversa mais recente aparece embaixo dela. Aqui, a caixa fica **fixa no
  rodapé** da coluna da conversa, sempre visível, e a conversa fica em ordem cronológica, com a mais recente logo
  acima da caixa (como num chat). A tela abre já rolada até o fim.
- A caixa tem abas **Ação pública** e **Ação interna**, que mudam a cor (pública na cor primária; interna em amarelo,
  como as notas internas, pelos tokens `nota-*`).
- **Barra de ferramentas:** negrito, itálico, sublinhado, lista, lista numerada, citação, link e limpar formatação;
  **anexar arquivo** (desabilitado até a Etapa 4); seletor de status ("Manter o status atual", "Aguardar cliente",
  "Resolver", só na ação pública); botão **Adicionar ação**. Ctrl+Enter envia.
- Recolhível: começa compacta (uma linha) e cresce ao clicar ou digitar, até um teto (cerca de 40% da altura da
  tela), com rolagem interna.
- **Rascunho:** o texto não enviado fica guardado no navegador por ticket, para não se perder ao trocar de aba.

### 5.3 Texto formatado e anexos

- **Editor:** **Tiptap 3.32.3** (sobre ProseMirror, licença MIT, só no navegador; resposta 7.5). D-052.
- **Armazenamento:** o HTML é **limpo no servidor** com `sanitize-html` 2.18.1, só com as marcações da barra de
  ferramentas (links só http/https/mailto, sempre em nova aba), e limpo de novo ao exibir. Vai para a coluna nova
  `interacao.html`; `interacao.texto` guarda sempre a versão em texto puro. Mensagem só com marcação ou script conta
  como vazia. As mensagens antigas, em texto puro, continuam como texto. Editar uma ação interna é em texto puro e
  descarta a formatação dela. O portal mostra a versão formatada das respostas; a caixa do cliente segue simples.
- **Filtro "Visualizar":** Ações públicas, Ações internas e Histórico de alterações (este desmarcado por padrão,
  como no Movidesk); escolha guardada no navegador.
- **Anexos:** dependem do armazenamento de arquivos, previsto para a **Etapa 4** (D-047). O botão aparece
  desabilitado, com a dica "Anexos chegam com a Etapa 4".

## 6. O que vem do Movidesk e o que muda

| Elemento | Movidesk | Aqui |
| --- | --- | --- |
| Abas de tickets no topo | Sim | Mantido |
| Barra de ícones à esquerda | Fixa, só ícones | Recolhível (ícones ↔ ícones e nomes) |
| Dados do ticket à esquerda e conversa à direita | Sim | Mantido |
| Caixa de resposta | No alto, conversa mais nova embaixo dela | Fixa no rodapé, ordem de chat |
| Ação pública / interna | Abas sobre a caixa | Mantido, com cor da borda |
| Status ao enviar | Seletor ao lado do botão | Mantido |
| Urgência | Vários níveis, coluna própria | Normal/Urgente, só pela cor vermelha |
| Categoria, Previsão de solução, Cc, Sequência | Campos fixos | Fora desta fase (podem virar campos adicionais) |

## 7. Perguntas e respostas (24/11/2026)

| # | Pergunta | Resposta do usuário |
| --- | --- | --- |
| 7.1 | Chamados atuais em `ALTA` viram Urgente ou Normal? | **Urgente** |
| 7.2 | Quem marca urgente? | **Todos os agentes** (sem permissão nova) |
| 7.3 | Urgentes sempre no topo da lista? | Sim |
| 7.4 | Quem cadastra Avisos e Links úteis? Avisos têm validade? | Sim (Administradores; validade opcional) |
| 7.5 | Pode instalar o editor Tiptap? | Sim |

## 8. Plano de implementação

Cada fase termina com testes, documentação e um commit.

| Fase | Entrega | Testes principais (situação) |
| --- | --- | --- |
| ✅ **A. Urgência** | Migração do enum (4 → 2 níveis); qualquer agente com `chamados.editar` marca e desmarca (sem permissão nova, resposta 7.2), com evento; portal sem urgência; formulários ajustados | Integração: cliente não define urgência; urgentes no topo; filtro só aceita os níveis novos; evento na linha do tempo. A conversão de dados da migração não tem teste automático (reversão na seção 2) |
| ✅ **B. Lista** | Largura total; coluna Agente com "Não assumido" e filtro; linha urgente em vermelho; coluna Urgência removida das visões; urgentes primeiro | Integração do filtro "Não assumido" e da ordenação; visões antigas com a coluna de urgência continuam abrindo |
| ✅ **C. Barra lateral e abas** | Barra recolhível com preferência guardada; faixa de abas (Início fixo, um ticket por aba, fechar, limite de 10) | Unitários da lógica das abas (abrir, fechar, limite, sem duplicar); conferência visual |
| ✅ **D. Página inicial** | Cartões Tickets (contadores), Dashboard, Configurações, Avisos e Links úteis; cadastros de avisos e links | Integração: contadores respeitam permissões; só Administradores cadastram |
| ✅ **E. Tela do ticket** | Duas colunas no estilo Movidesk; conversa em ordem de chat; caixa fixa no rodapé com abas pública/interna, editor rico, status e rascunho; HTML limpo no servidor | Integração: HTML perigoso é removido; mensagem antiga em texto puro continua igual; conferência visual |
| **F. Anexos** | Botão de anexo na caixa (junto com a Etapa 4) | Na Etapa 4 |

Feito na ordem A → B → C → E → D. Testes: `visoes/validacao-bordas.test.ts` e `bordas-visoes.integracao.test.ts`
(urgência, ordenação), `portal.integracao.test.ts` (cliente não define urgência; HTML limpo e entregue ao portal),
`texto-rico.test.ts`, `abas.test.ts`, `inicio/servico.integracao.test.ts`. Conferência visual com o Chrome headless
(lista, ticket, caixa de resposta com envio real, barra recolhida, celular, Início).
