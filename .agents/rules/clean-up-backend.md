Auditoria EXAUSTIVA em modo SOMENTE LEITURA de TODO o backend (`backend/src/` e `Migrations/`). NÃO edite nem apague nada.

### MECANISMO OBRIGATÓRIO (LISTA DE PRESENÇA)

1. Primeiro execute `git ls-files backend/src` para obter a lista completa de arquivos.
2. Você é OBRIGADO a abrir e ler **TODOS** os arquivos `.cs` e `.json` dessa lista (não faça apenas `grep`).
3. Também inspecione os arquivos em `Migrations/` especificamente procurando `HasData`, `InsertData`, `migrationBuilder.Sql` ou qualquer dado mockado sendo inserido no SQLite.
4. Na sua resposta final, **CADA arquivo** retornado pelo `git ls-files backend/src` DEVE aparecer na tabela de controle com status `LIMPO` ou `ACHADO`. Se algum arquivo ficar de fora da lista, a auditoria é inválida.

### O QUE PROCURAR EM CADA ARQUIVO

- Mocks, stubs, fakes e dados de exemplo (ex.: `DatabaseSeeder`, `StubGameCatalogProvider`, `EmailSenders`, `SeedDurationProvider`, `DurationCatalogSeedImporter`, listas/arrays estáticos, usuários fictícios, jogos/runs/amizades fake).
- Fallbacks silenciosos (ex.: se env var/API externa/SMTP/IGDB faltar, cair em implementação fake em vez de falhar em produção).
- Hardcoded: `localhost`, portas, IPs, URLs fixas, caminhos locais (`/home/...`), credenciais, JWT secrets, connection strings, `AllowAnyOrigin()`, `MapOpenApi()` ou debug fora de `IsDevelopment()`.
- Código morto: endpoints, services, interfaces, DTOs, métodos privados/públicos não referenciados, código comentado, arquivos antigos/duplicados.
- Logs de debug (`Console.WriteLine`), `TODO`, `FIXME`, `HACK`.
- Problemas de SQLite em produção (caminho relativo inseguro, falta de WAL mode, seed rodando sem guarda de ambiente).

### FORMATO DA RESPOSTA

1. **Tabela de Achados** (ordenada por `ALTO` → `MÉDIO` → `BAIXO`):
   `| Arquivo:Linha | Tipo | Trecho/Evidência | Risco | Ação (REMOVER / CORRIGIR / REVISAR) |`
2. **Lista de Presença Completa:**
   `| Arquivo | Lido por completo? (SIM/NÃO) | Status (LIMPO/ACHADO) |`
