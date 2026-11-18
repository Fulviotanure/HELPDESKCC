# infraestrutura/

Ambientes e operação.

| Caminho | Conteúdo | Situação |
| --- | --- | --- |
| `local/docker-compose.yml` | Ambiente de desenvolvimento: PostgreSQL 16, Redis 7.4, Mailpit | Pronto (Etapa 0) |
| `producao/` | Docker Compose/imagens da VPS, proxy, `.env.exemplo` | Etapa 6 |
| `backup/` | Backup e restauração do PostgreSQL e dos anexos | Etapa 6 |
| `monitoramento/` | Sentry/GlitchTip, Uptime Kuma (usa `/api/saude`) | Etapa 6 |

## Ambiente local

```powershell
docker compose -f infraestrutura/local/docker-compose.yml up -d     # subir
docker compose -f infraestrutura/local/docker-compose.yml ps        # situação
docker compose -f infraestrutura/local/docker-compose.yml stop      # parar (mantém os dados)
docker compose -f infraestrutura/local/docker-compose.yml logs -f banco
```

| Serviço | Container | Endereço |
| --- | --- | --- |
| PostgreSQL 16 | `chamados-banco` | `localhost:5432`, banco/usuário `chamados` |
| Redis 7.4 | `chamados-fila` | `localhost:6379` |
| Mailpit | `chamados-email` | SMTP `localhost:1025` · caixa de entrada <http://localhost:8025> |

Portas presas a `127.0.0.1`. As credenciais do compose são só do ambiente local, com dados fictícios.
Armazenamento de anexos compatível com S3 entra na Etapa 4 (D-021).

**Apagar os dados locais** (`down -v`) remove o banco inteiro: só com pedido explícito.

Arquivos `.env` reais nunca são versionados, exibidos ou copiados para documentação.
