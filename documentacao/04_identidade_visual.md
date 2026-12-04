# Identidade Visual

Paleta, tipografia e uso do logo do sistema (D-019). Base: logo oficial do Conciliador Contábil (pasta da marca no
Google Drive), refinada para interface (só tema claro, D-083). Prévia visual:
[referencias/marca/previa_paleta.html](referencias/marca/previa_paleta.html) (abrir no navegador).

## 1. Cores da marca (medidas nos pixels do logo oficial)

| Nome | Hex | Uso |
| --- | --- | --- |
| **Índigo Conciliador** | `#2B117C` | Cor principal: botões primários, menu ativo, cabeçalhos, títulos |
| **Verde Conciliador** | `#28DB89` | Destaque: botão "Abrir chamado", indicadores de sucesso, foco, detalhes |

O texto de referência recebido (azul `#0B5394`/`#1565C0`, verde `#2E7D32`/`#34A853`) não corresponde ao logo; a
paleta segue o logo.

**Regra de ouro:** o verde nunca é usado como cor de texto ou ícone sobre fundo claro (contraste 1,8:1). Sobre ele, o
texto é sempre índigo escuro.

**Regra dos botões (D-063):** o texto do botão vem sempre do par de tokens do fundo (`primaria` + `primaria-texto`,
`destaque` + `destaque-texto`, `erro` + `erro-texto`). Nunca texto preto ou escuro sobre botão escuro.
No CSS, o reset de botão (`font`, `color`) só com `:where(...)`, para não vencer a cor definida na classe do botão.

## 2. Escalas

| Tom | Índigo | Verde |
| --- | --- | --- |
| 50 | `#F3F0FB` | `#ECFDF5` |
| 100 | `#E6E0F7` | `#D1FAE5` |
| 200 | `#CBBFEF` | `#A7F3CF` |
| 300 | `#A797E3` | `#6EE9B0` |
| 400 | `#7F68D3` | **`#28DB89`** (marca) |
| 500 | `#5B3FC0` | `#1FBF76` |
| 600 | `#4526A6` | `#15995E` |
| 700 | `#3B1F9E` | `#11784B` |
| 800 | **`#2B117C`** (marca) | `#0F5E3C` |
| 900 | `#1F0B5C` | `#0B4530` |
| 950 | `#140640` | `#062A1D` |

Neutros levemente arroxeados (combinam com o índigo melhor que o cinza puro). **Só existe o tema claro** (D-083): não há modo
escuro, botão de tema nem escolha de aparência; um valor por token.

## 3. Tokens de interface

Nomes em português, prontos para virar variáveis CSS / tema do Tailwind na Etapa 0.

| Token | Valor | Uso |
| --- | --- | --- |
| `--fundo` | `#F6F5FA` | Fundo da página |
| `--superficie` | `#FFFFFF` | Cartões, tabelas, painéis |
| `--superficie-elevada` | `#FFFFFF` | Menus suspensos, modais |
| `--superficie-marca` | `#2B117C` | Barra lateral / cabeçalho |
| `--borda` | `#E4E2EC` | Divisórias e bordas de cartões (decorativas) |
| `--borda-forte` | `#8A859E` | Borda de campos, caixas de seleção e botões secundários (3,5:1) (D-064) |
| `--texto` | `#1C1830` | Texto principal |
| `--texto-secundario` | `#625E73` | Rótulos, metadados |
| `--texto-desabilitado` | `#9A96A8` | Desabilitado |
| `--primaria` | `#2B117C` | Botão primário |
| `--primaria-texto` | `#FFFFFF` | Texto sobre o botão primário |
| `--primaria-hover` | `#3B1F9E` | Hover do botão primário |
| `--destaque` | `#28DB89` | Botão de destaque ("Abrir chamado") |
| `--destaque-texto` | `#1F0B5C` | Texto sobre o destaque |
| `--link` | `#4526A6` | Links, ícones ativos |
| `--selecao` | `#E6E0F7` | Linha selecionada, item ativo do menu |
| `--foco` | `#2B117C` | Anel de foco (2 px) com halo verde `--anel-halo` (`rgb(40 219 137 / 0.55)`, 5 px): o verde sozinho dá 1,8:1 sobre branco (D-064) |
| `--sucesso` | `#11784B` | Texto/ícone de sucesso |
| `--aviso` | `#B45309` | Texto/ícone de aviso |
| `--erro` | `#C81E1E` | Texto/ícone de erro |
| `--erro-texto` | `#FFFFFF` | Texto sobre fundo `--erro` (selo e botão Urgente) (D-064) |
| `--info` | `#1D5FD1` | Texto/ícone informativo |
| `--barra-texto` / `--barra-suave` | `#D9D3F0` / `#B9AEE0` | Texto e rótulos de grupo sobre a barra lateral índigo (D-068) |
| `--destaque-hover` | `#1FBF76` | Botão de destaque (verde) ao passar o mouse |
| `--nota-texto` | `#6B4A00` | Texto de apoio da ação interna (balão amarelo) |
| `--bolha-agente` | `#EDE9FA` | Balão da resposta da equipe na conversa |
| `--bolha-whatsapp` | `#DCF8C6` | Balão de mensagem que veio ou foi pelo WhatsApp, dos dois lados (D-130) |
| `--bolha-whatsapp-borda` | `#A8DC8A` | Borda do balão do WhatsApp (D-130) |
| `--hover-linha` | `#F3F0FB` | Fundo ao passar o mouse em linhas, itens e botões secundários (D-064) |
| `--urgente-fundo` / `--urgente-hover` | `#FBEFEF` / `#F7E2E2` | Fundo da linha urgente na lista, com a faixa de 4 px em `--erro` (D-064) |

**Só tema claro (D-083).** O modo escuro (grafite, D-071) foi retirado para o sistema ficar mais simples de mexer: um valor por token,
sem botão de tema nem escolha de aparência. O verde continua reservado ao destaque, para nunca haver dois botões verdes lado a lado;
sobre ele o texto é índigo escuro.

Contrastes conferidos (WCAG 2.1) e **travados em teste** (`aplicacao/src/app/identidade-visual.test.ts`): todos os pares texto/fundo
acima ≥ 4,5:1 (texto principal 17,2:1; botão primário 14,3:1; destaque 9,2:1), bordas e foco ≥ 3:1, e esta tabela igual ao CSS.

## 4. Cores funcionais do chamado

| Elemento | Valores |
| --- | --- |
| Status | Novo: verde forte da marca (fundo `#28db89`, texto índigo escuro `#1f0b5c`, pedido do usuário em 03/12/2026) · Em atendimento: info (azul) · Aguardando cliente: aviso (âmbar) · Resolvido: sucesso (verde) · Fechado: neutro · Cancelado: neutro tachado |
| Urgência (faixa lateral) | Baixa: neutro `#9A96A8` · Média: info `#1D5FD1` · Alta: laranja `#EA580C` · Urgente: erro `#C81E1E` |
| Agendamento de retorno (no lugar do SLA, D-054) | Futuro: texto principal · hoje: info · na hora: aviso · atrasado: erro com ponto pulsante; o horário vai sempre escrito, a cor nunca vai sozinha |
| Nota interna | Fundo `#FFF8E1`, borda `#F5C451`, ícone de cadeado |

Selos (badges): fundo no tom 50/100 da cor com texto no tom 700/800. Os valores prontos estão nos tokens `--st-novo-*`, `--st-atendimento-*`,
`--st-cliente-*`, `--st-resolvido-*` e `--st-fechado-*` (D-064); todos passam de 6:1.

## 5. Tipografia

- **Inter** (Google Fonts) para toda a interface; **área de atendimento com texto base de 14 px** (D-068, como no desenho), portal e telas de entrada em 16 px; números tabulares nas tabelas e cronômetros de SLA.
- Escala: 12 · 14 (padrão das tabelas) · 16 (texto) · 20 · 24 · 30 px. Pesos 400, 500, 600, 700.
- O nome "Conciliador Contábil" aparece sempre pelo logo (imagem), nunca recriado em texto.

## 6. Forma e espaçamento

- Raio dos cantos: 8 px (botões, campos), 12 px (cartões, modais), selos totalmente arredondados.
- Espaçamento em múltiplos de 4 px. Sombras suaves só em elementos elevados (menus, modais).
- Ícones de linha (Lucide), 16–20 px, traço 1,75 — conversam com as linhas curvas do logo.

## 7. Logo

Arquivos em `referencias/marca/` (originais no Drive da empresa, 1313×462 px, fundo transparente):

| Arquivo | Onde usar |
| --- | --- |
| `logo_horizontal_indigo_verde.png` | Fundo claro (login, portal, e-mails) |
| `logo_horizontal_branco_verde.png` | Fundo índigo (barra lateral) e painel da marca do login |
| `logo_horizontal_branco.png` | Fundo colorido ou foto, quando o verde não contrastar |

Também existem no Drive: preto+verde, preto+branco, preto mono, azul+branco e variações "cor1" a "cor5" (cor1 =
preto). Pendente: versões em **SVG** e o **símbolo isolado** (para favicon e ícone do app) — pedir à equipe de
marketing; até lá, recortar o símbolo do PNG.
