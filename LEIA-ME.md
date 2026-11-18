# Sistema de Chamados – Conciliador Contábil

Central de chamados própria do Conciliador Contábil, substituta do Movidesk, construída do zero em
Next.js + TypeScript + PostgreSQL.

## Por onde começar

1. [documentacao/02_estado_atual.md](documentacao/02_estado_atual.md) — onde paramos e o próximo passo.
2. [documentacao/00_documentacao_central.md](documentacao/00_documentacao_central.md) — tudo o que o sistema precisa fazer.
3. [documentacao/01_decisoes.md](documentacao/01_decisoes.md) — decisões tomadas e o motivo (prevalece em conflito).
4. [documentacao/04_identidade_visual.md](documentacao/04_identidade_visual.md) — cores, tipografia e logo.

## Mapa das pastas

| Pasta | Conteúdo |
| --- | --- |
| `documentacao/` | Documentação central, decisões, estado atual, diário de sessões, especificações por módulo (`modulos/`) e evidências (`referencias/`) |
| `aplicacao/` | Código do sistema (Next.js, Prisma, tarefas em segundo plano) |
| `infraestrutura/` | Docker Compose local e de produção, backup, monitoramento |
| `testes/` | Testes de ponta a ponta, de segurança e roteiros manuais |
| `migracao/` | Importação dos dados do Movidesk (só antes da virada) |
| `automacao/` | Scripts de organização do trabalho (`sessao.ps1`) |

Na raiz ficam apenas este arquivo, o `CLAUDE.md` (instruções para assistentes de IA) e configurações de ferramentas.

## Roteiro de cada sessão de trabalho

```powershell
# INÍCIO – confere a estrutura, mostra estado atual, últimas decisões e ferramentas
.\automacao\sessao.ps1 inicio -Pedido "o que será feito"

# MEIO – ponto de controle: o que mudou, testes, lembrete de decisões
.\automacao\sessao.ps1 meio

# DECISÃO – registra no topo de 01_decisoes.md com o próximo número (a qualquer momento)
.\automacao\sessao.ps1 decisao -Titulo "..." -Decisao "..." -Motivo "..." [-Contexto "..."] [-Impacto "..."]

# FIM – exige estado atual atualizado, decisão registrada (ou -SemDecisoes), testes verdes e resumo
.\automacao\sessao.ps1 fim -Resumo "uma linha do que foi feito" [-SemDecisoes]
```

`verificar` confere só a estrutura. Se o PowerShell bloquear a execução do script, use
`powershell -ExecutionPolicy Bypass -File .\automacao\sessao.ps1 inicio`.
