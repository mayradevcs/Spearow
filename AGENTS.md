# Regras de execução:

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

# Regras de Higiene, Simplicidade e Performance (Frontend & Backend)

### Higiene e Arquitetura

- Não deixe props, variáveis, imports, tipos ou arquivos órfãos após editar um código.
- Não coloque páginas, layouts, helpers ou estado dentro de `router.tsx` (apenas declaração de rotas).
- Features não importam internals de outra feature; código usado por 2+ features vai para `src/shared/`.
- Nunca use arrays/objetos mockados em telas de produção (mocks ficam apenas em projetos/arquivos de teste).

### Anti-Boilerplate e DRY

- **Reaproveite antes de criar:** Antes de escrever um helper, hook, tipo ou componente, procure se já existe algo equivalente no repositório.
- **Não duplique lógica:** Transformações/normalizações usadas em mais de um lugar (`useMemo`, `useEffect`, JSX ou endpoints) viram uma única função pura.
- **Sem abstração prematura (KISS/YAGNI):** Não crie arquivo novo, _wrapper_, interface genérica ou camada extra para código simples de uso único. Só extraia hook ou subcomponente quando o arquivo realmente passar de ~250 linhas ou misturar UI + validação + fetch.

### Performance (Rápido por Padrão)

- **Buscas e chamadas HTTP (Frontend):** Sempre usar debounce (~350ms) e `AbortController` para cancelar requisições anteriores em campos de pesquisa.
- **Backend / APIs externas:** Nunca fazer chamadas HTTP externas em loop dentro de listagens ou buscas (ex.: HLTB por item). Use consulta em lote no SQLite e `IMemoryCache` para respostas e tokens (ex.: OAuth Twitch/IGDB).
- **Banco de dados (EF Core / SQLite):** Consultas de leitura usam `AsNoTracking()` e projeção (`Select`) trazendo apenas as colunas necessárias.
- **Otimização sem teatro:** Não espalhe `useMemo`/`useCallback` em cálculos triviais; otimize onde há custo real (rede, banco, loops grandes ou re-renders pesados).
