# Identidade Visual

Paleta, tipografia e uso do logo do sistema (D-019). Base: logo oficial do Conciliador Contábil (pasta da marca no
Google Drive), refinada para interface com modo claro e escuro. Prévia visual:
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

Neutros levemente arroxeados (combinam com o índigo melhor que o cinza puro).

## 3. Tokens de interface

Nomes em português, prontos para virar variáveis CSS / tema do Tailwind na Etapa 0.

| Token | Claro | Escuro | Uso |
| --- | --- | --- | --- |
| `--fundo` | `#F6F5FA` | `#110D1F` | Fundo da página |
| `--superficie` | `#FFFFFF` | `#1A1530` | Cartões, tabelas, painéis |
| `--superficie-elevada` | `#FFFFFF` | `#231D3D` | Menus suspensos, modais |
| `--superficie-marca` | `#2B117C` | `#1A1530` | Barra lateral / cabeçalho |
| `--borda` | `#E4E2EC` | `#2F2850` | Bordas e divisórias |
| `--texto` | `#1C1830` | `#F2F0FA` | Texto principal |
| `--texto-secundario` | `#625E73` | `#A9A3C0` | Rótulos, metadados |
| `--texto-desabilitado` | `#9A96A8` | `#6B6585` | Desabilitado |
| `--primaria` | `#2B117C` | `#6B52CC` | Botão primário |
| `--primaria-texto` | `#FFFFFF` | `#FFFFFF` | Texto sobre o botão primário |
| `--primaria-hover` | `#3B1F9E` | `#5B3FC0` | Hover do botão primário |
| `--destaque` | `#28DB89` | `#28DB89` | Botão de destaque ("Abrir chamado") |
| `--destaque-texto` | `#1F0B5C` | `#140640` | Texto sobre o destaque |
| `--link` | `#4526A6` | `#B3A5EC` | Links, ícones ativos |
| `--selecao` | `#E6E0F7` | `#2F2850` | Linha selecionada, item ativo do menu |
| `--foco` | `#28DB89` | `#28DB89` | Anel de foco (2 px) |
| `--sucesso` | `#11784B` | `#4ADE9A` | Texto/ícone de sucesso |
| `--aviso` | `#B45309` | `#FBBF24` | Texto/ícone de aviso |
| `--erro` | `#C81E1E` | `#F87171` | Texto/ícone de erro |
| `--info` | `#1D5FD1` | `#60A5FA` | Texto/ícone informativo |

No escuro, o índigo da marca some no fundo; o botão primário clareia para `#6B52CC` (3,4:1 contra o fundo, 5,7:1
com texto branco). O verde continua reservado ao destaque, nos dois temas, para nunca haver dois botões verdes lado
a lado.

Contrastes conferidos (WCAG 2.1): todos os pares texto/fundo acima ≥ 4,5:1 (texto principal 15,8:1 no claro e
16,9:1 no escuro; botão primário 14,3:1 no claro e 5,7:1 no escuro; destaque 9,2:1 e 10,3:1).

## 4. Cores funcionais do chamado

| Elemento | Valores |
| --- | --- |
| Status | Novo: índigo · Em atendimento: info (azul) · Aguardando cliente: aviso (âmbar) · Resolvido: sucesso (verde) · Fechado: neutro · Cancelado: neutro tachado |
| Urgência (faixa lateral) | Baixa: neutro `#9A96A8` · Média: info `#1D5FD1` · Alta: laranja `#EA580C` · Urgente: erro `#C81E1E` |
| SLA | > 4 h úteis: sucesso · 2–4 h: aviso · < 2 h: laranja `#EA580C` · vencido: erro (pulsando) |
| Nota interna | Fundo `#FFF8E1` (escuro `#2E2510`), borda `#F5C451`, ícone de cadeado |

Selos (badges): fundo no tom 50/100 da cor com texto no tom 700/800 (claro); no escuro, fundo da cor com 15% de
opacidade e texto no tom claro.

## 5. Tipografia

- **Inter** (Google Fonts) para toda a interface; números tabulares nas tabelas e cronômetros de SLA.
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
| `logo_horizontal_branco_verde.png` | Fundo escuro ou índigo (barra lateral, modo escuro) |
| `logo_horizontal_branco.png` | Fundo colorido ou foto, quando o verde não contrastar |

Também existem no Drive: preto+verde, preto+branco, preto mono, azul+branco e variações "cor1" a "cor5" (cor1 =
preto). Pendente: versões em **SVG** e o **símbolo isolado** (para favicon e ícone do app) — pedir à equipe de
marketing; até lá, recortar o símbolo do PNG.
