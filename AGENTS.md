## Protocolo de Transparência na CLI (Obrigatório)

Antes de executar **qualquer** edição de arquivo ou comando no terminal, emita uma linha curta de status no formato:
`-> [Ação] caminho/do/arquivo — motivo objetivo em 1 frase`

Regras de execução:

1. **Nunca execute ferramentas em silêncio:** Sempre informe o caminho exato do arquivo que será criado/alterado ou o comando que vai rodar antes de disparar a tool.
2. **Explique falhas imediatamente:** Se um comando (`dotnet test`, `bun run build`, `docker compose`) falhar, resuma a causa raiz em até 3 linhas antes de tentar corrigir.
3. **Checkpoint após cada etapa:** Ao concluir um grupo de alterações, liste os arquivos modificados e o resultado da validação.
4. **Concisão:** Mantenha cada aviso entre 1 e 2 linhas para não desperdiçar janela de contexto.

# Spearow — Instruções do Repositório

- **Stack:** C# / .NET 10 (Minimal APIs, EF Core, SQLite) | React, TypeScript, Tailwind CSS v4, Vite, Bun.
- **Tooling:** No frontend, use exclusivamente `bun` (proibido `npm` ou `yarn`). Testes backend em NUnit 5.
- **Regras Obrigatórias:** Antes de editar qualquer código, leia e respeite os contratos em:
  1. `.agents/rules/auth-security.md` — Autenticação, JWT em memória, cookie `spearow_refresh`, rate limit e rotação de tokens.
  2. `.agents/rules/architecture-and-api.md` — Clean Architecture, Vertical Slices, restrições de domínio e integração IGDB.
