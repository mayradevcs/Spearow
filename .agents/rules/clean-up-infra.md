Auditoria EXAUSTIVA em modo SOMENTE LEITURA de toda a configuração, infra e dependências do repositório. NÃO edite nem apague nada.

### ARQUIVOS A LER POR COMPLETO

Liste e leia todos os arquivos de raiz e infra: `Dockerfile*`, `*compose*.yml`, `*compose*.yaml`, `.dockerignore`, `.gitignore`, `nginx*.conf`, `.env*`, `.github/workflows/*`, `justfile`, `Directory.Packages.props`, todos os `*.csproj`, `package.json` e quaisquer scripts `.sh`/`.ps1`.

### O QUE PROCURAR

- Segredos, senhas, tokens, connection strings ou IPs hardcoded em qualquer arquivo de config/workflow.
- `.dockerignore` incompleto (deixando `.env*`, `*.db`, `*.sqlite*`, `.git`, `node_modules`, `bin`, `obj`, `tests` irem para o contexto do Docker).
- `Dockerfile` sem multi-stage ou copiando lixo para a imagem final.
- Volume do SQLite mal configurado ou ausente; ausência de arquivo `compose` de produção separado do `compose.local.yml`.
- Referências velhas (ex.: DigitalOcean, caminhos `/home/...`, portas antigas, domínios de teste).
- Pacotes NuGet (`Directory.Packages.props` / `*.csproj`) e npm (`package.json`) sem uso real no código (confirme com `git grep` antes de marcar).
- Arquivos soltos na raiz ou em pastas esquecidas (`.bak`, `.tmp`, `.old`, `.db`, screenshots, rascunhos).

### FORMATO DA RESPOSTA

1. **Tabela de Achados** (`ALTO` → `MÉDIO` → `BAIXO`):
   `| Arquivo:Linha | Tipo | Evidência | Risco | Ação (REMOVER / CORRIGIR / REVISAR) |`
2. **Lista de Presença Completa:**
   `| Arquivo | Lido por completo? (SIM/NÃO) | Status (LIMPO/ACHADO) |`
