# Módulo 04 – Reformulação da interface do atendimento e urgência simplificada

**Situação:** especificação e plano de implementação. Pedido do usuário em 24/11/2026; decisões D-050 e D-051.
**Ainda não implementado.** As perguntas em aberto (seção 7) precisam de resposta antes da fase indicada.

Referência de layout: a tela de ticket do Movidesk, que é a ferramenta usada hoje (seção 6). A ideia é manter a
disposição a que a equipe já está acostumada e corrigir o que incomoda.

## 1. O que foi pedido

| # | Pedido | Onde |
| --- | --- | --- |
| 1 | Urgência com só dois níveis: **Normal** e **Urgente** | Banco, regras, telas |
| 2 | Chamado urgente marcado em **vermelho**; **sem coluna de urgência** na lista | Lista de tickets |
| 3 | **Só o N1** marca um chamado como urgente | Regra no servidor |
| 4 | Coluna **Agente** na lista: mostra se o chamado já foi assumido e por quem | Lista de tickets |
| 5 | **Abas** no topo, como no Movidesk: cada ticket aberto vira uma aba | Layout do atendimento |
| 6 | **Página inicial** com atalhos: Tickets, Configurações, Dashboard, Avisos e Links úteis | `/atendimento` |
| 7 | Página de chamados **larga**, usando o máximo da tela | Lista e tela do ticket |
| 8 | **Barra lateral recolhível** (só ícones ↔ ícones e nomes) | Layout do atendimento |
| 9 | Caixa de resposta **fixa no rodapé** da tela do ticket, com formatação de texto e anexos | Tela do ticket |

## 2. Urgência: Normal e Urgente (D-050)

- O enum `UrgenciaChamado` passa a ter só `NORMAL` e `URGENTE`. O padrão é `NORMAL`.
- **Migração dos chamados existentes:** `URGENTE` continua `URGENTE`; `ALTA`, `MEDIA` e `BAIXA` viram `NORMAL`
  (pergunta 7.1). Só migração no banco local de desenvolvimento; os dados importados do Movidesk passam pela mesma regra.
- **Quem marca:** só quem tem a nova permissão `chamados.marcar_urgente`. Ela vem no perfil do N1 e no de
  Administradores (pergunta 7.2). Sem a permissão, o campo aparece só para leitura, e o servidor recusa a mudança.
- **Abertura:** o cliente, no portal, não escolhe urgência: todo chamado entra como Normal. Na abertura pelo agente,
  o campo só aparece para quem tem a permissão.
- **Marcação visual:** na lista, a linha do chamado urgente ganha uma faixa vermelha à esquerda e o número em
  vermelho, com o texto "Urgente" para leitor de tela. A cor vem de um token (`erro`), nunca de hex solto. A coluna
  "Urgência" sai da lista e das visões salvas (Etapa 2).
- **Ordenação:** urgentes primeiro, dentro de cada visão (pergunta 7.3).
- **Linha do tempo:** marcar e desmarcar como urgente gera evento com autor e data.
- **Portal:** o cliente não vê a urgência.

## 3. Lista de tickets

- **Largura total:** a lista deixa de ter a largura máxima atual (`max-w-*`) e ocupa a área toda ao lado da barra
  lateral, com margem lateral pequena.
- **Coluna Agente:** mostra o nome do responsável. Sem responsável, mostra "Não assumido" em cinza, e esse estado
  também serve de filtro. A coluna pode ser ordenada.
- **Sem coluna de urgência:** a urgência aparece pela cor da linha (seção 2).
- **Colunas padrão:** Nº, Assunto, Cliente (empresa), Solicitante, Serviço, Status, Agente, Fila e Atualizado em.
  As visões salvas continuam podendo escolher as colunas.

## 4. Estrutura do atendimento

### 4.1 Barra lateral recolhível

- Dois estados: **expandida** (ícone e nome) e **recolhida** (só ícone, com o nome em dica ao passar o mouse).
- Um botão no rodapé da barra alterna os estados. A escolha fica no navegador (`localStorage`, com try/catch); sem
  ela, a barra começa expandida em telas largas e recolhida em telas estreitas.
- No celular, a barra vira gaveta aberta pelo botão de menu.

### 4.2 Abas no topo

- Uma faixa de abas no topo do atendimento, como no Movidesk. A primeira aba é fixa (**Início**); cada ticket aberto
  vira uma aba com o número e o começo do assunto ("#123 - Falha na…").
- Clicar numa aba troca de ticket sem perder as outras; o "×" fecha a aba; o "+" abre um novo ticket.
- Listas e configurações abrem na aba atual; só tickets geram aba nova.
- As abas abertas ficam guardadas no navegador da pessoa (`localStorage`), para voltar a elas depois de recarregar.
  Não vão para o banco nesta fase.
- Limite de 10 abas: a 11ª fecha a mais antiga que não estiver fixada.
- Técnica: as abas são links do Next.js (cada aba é uma URL). Não há várias páginas montadas ao mesmo tempo, então a
  memória e o rascunho de cada ticket ficam no navegador (seção 5.3).

### 4.3 Página inicial (`/atendimento`)

Cartões de atalho em grade:

| Cartão | Conteúdo |
| --- | --- |
| **Tickets** | Contadores das visões principais (Meus abertos, Não assumidos, Urgentes, Aguardando cliente); clique abre a lista filtrada |
| **Dashboard** | Atalho; os indicadores ainda serão definidos (pendência antiga) |
| **Configurações** | Atalho, só para quem tem permissão |
| **Avisos** | Recados da equipe, cadastrados por Administradores (título, texto, validade) |
| **Links úteis** | Lista de links cadastrados por Administradores (nome, endereço, descrição) |

Avisos e Links úteis são cadastros novos: duas tabelas pequenas, a permissão `avisos.gerenciar` e uma tela em
Configurações (pergunta 7.4).

## 5. Tela do ticket

### 5.1 Disposição (baseada no Movidesk)

- **Cabeçalho:** empresa → solicitante → número, como links; à direita, o status e o menu "Opções".
- **Coluna esquerda (dados do ticket):** Solicitante, Serviço, Urgência (Normal/Urgente; editável só com a
  permissão), Responsável (com "Atribuir para mim"), Fila, Tags, Observadores e campos adicionais. Essa coluna rola
  separada da conversa.
- **Coluna direita (conversa):** assunto e "aberto por … em …"; filtros de exibição (públicas, internas, histórico de
  alterações); a linha do tempo.
- Largura total da tela, como a lista.

### 5.2 Diferença em relação ao Movidesk: caixa de resposta no rodapé

- No Movidesk, a caixa fica no alto e a conversa mais recente aparece embaixo dela. Aqui, a caixa fica **fixa no
  rodapé** da coluna da conversa, sempre visível, e a conversa fica em ordem cronológica, com a mais recente logo
  acima da caixa (como num chat). A tela abre já rolada até o fim.
- A caixa tem abas **Ação pública** e **Ação interna**, que mudam a cor da borda (pública em azul, interna em roxo,
  pelos tokens).
- **Barra de ferramentas:** negrito, itálico, sublinhado, listas, link, citação e limpar formatação; **anexar
  arquivo**; seletor de status ("Manter o status atual", "Aguardar cliente", "Resolver"...); botão **Adicionar ação**.
- Recolhível: começa compacta (uma linha) e cresce ao clicar ou digitar, até um teto (cerca de 40% da altura da
  tela), com rolagem interna.
- **Rascunho:** o texto não enviado fica guardado no navegador por ticket, para não se perder ao trocar de aba.

### 5.3 Texto formatado e anexos

- **Editor:** precisa de uma biblioteca de editor de texto rico. Proposta: **Tiptap** (sobre ProseMirror, licença
  MIT, sem servidor externo). Dependência nova: será registrada como decisão antes de instalar (pergunta 7.5).
- **Armazenamento:** a mensagem é gravada em HTML **limpo no servidor**, só com as marcações permitidas pela lista
  da barra de ferramentas. Isso evita injeção de script (D-012). As mensagens antigas, em texto puro, continuam sendo
  exibidas como texto.
- **Anexos:** dependem do armazenamento de arquivos, previsto para a **Etapa 4** (D-047). O botão de anexo entra
  junto com essa etapa; até lá ele não aparece.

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

## 7. Perguntas em aberto

| # | Pergunta | Proposta | Antes da fase |
| --- | --- | --- | --- |
| 7.1 | Chamados atuais em `ALTA` viram Urgente ou Normal? | Normal (só `URGENTE` continua urgente) | A |
| 7.2 | "Só o N1" quer dizer quem está na fila Suporte – N1 ou uma permissão dada ao perfil N1? | Permissão `chamados.marcar_urgente` no perfil N1 e no de Administradores, ajustável na tela de perfis | A |
| 7.3 | Urgentes sempre no topo da lista? | Sim, dentro de cada visão | A |
| 7.4 | Quem cadastra Avisos e Links úteis? Avisos têm validade? | Administradores; aviso com data de fim opcional | D |
| 7.5 | Pode instalar o editor Tiptap? | Sim (MIT, só no navegador) | E |

## 8. Plano de implementação

Cada fase termina com testes, documentação e um commit.

| Fase | Entrega | Testes principais |
| --- | --- | --- |
| **A. Urgência** | Migração do enum (4 → 2 níveis); permissão `chamados.marcar_urgente`; ação "Marcar/desmarcar urgente" com evento; portal sem urgência; formulários ajustados | Integração: sem permissão é recusado; cliente não define urgência; migração dos valores; evento na linha do tempo |
| **B. Lista** | Largura total; coluna Agente com "Não assumido" e filtro; linha urgente em vermelho; coluna Urgência removida das visões; urgentes primeiro | Integração do filtro "Não assumido" e da ordenação; visões antigas com a coluna de urgência continuam abrindo |
| **C. Barra lateral e abas** | Barra recolhível com preferência guardada; faixa de abas (Início fixo, um ticket por aba, fechar, limite de 10) | Unitários da lógica das abas (abrir, fechar, limite, sem duplicar); conferência visual |
| **D. Página inicial** | Cartões Tickets (contadores), Dashboard, Configurações, Avisos e Links úteis; cadastros de avisos e links | Integração: contadores respeitam permissões; só Administradores cadastram |
| **E. Tela do ticket** | Duas colunas no estilo Movidesk; conversa em ordem de chat; caixa fixa no rodapé com abas pública/interna, editor rico, status e rascunho; HTML limpo no servidor | Integração: HTML perigoso é removido; mensagem antiga em texto puro continua igual; conferência visual |
| **F. Anexos** | Botão de anexo na caixa (junto com a Etapa 4) | Na Etapa 4 |

Ordem sugerida: A → B → C → E → D. A e B mexem em dados e regras e são pequenas; C e E mudam a experiência do dia a
dia; D depende de cadastros novos. A Etapa 3 (portal) fecha o passo 6 antes ou em paralelo, conforme o usuário preferir.
