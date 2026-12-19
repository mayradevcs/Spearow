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

### Trava de Escopo e Código Legado (Obrigatório)

- **Escopo mínimo (Minimal Diff):** Altere apenas os arquivos explicitamente pedidos ou estritamente necessários para compilar e passar os testes. Proibido refatorar, renomear ou "limpar" arquivos fora da tarefa atual.
- **Sem compatibilidade fantasma:** Ao substituir ou remover um campo, endpoint, entidade ou componente, apague o código antigo e atualize todos os chamadores no mesmo passo. Não mantenha aliases, wrappers ou fallbacks para código morto (exceto quando pedido explicitamente).
- **Checagem de órfãos:** Antes de concluir qualquer remoção ou refactor, busque referências no repositório todo para garantir que não sobrou arquivo, export, DTO ou `using` sem uso.
- **Proibições de legado e padrões antigos neste repositório:**
  - Não referencie nem recrie entidades/tabelas removidas (ex.: `UserGameEntries`, `ProgressLogs` e logs legados de sessão).
  - Não use `Environment.GetEnvironmentVariable(...)` direto em endpoints/services; leia sempre via `IConfiguration` (ou `IOptions<T>`).
  - Não use `DateTime.Now` / `DateTime.UtcNow`; injete e use `TimeProvider`.
  - Não use `ToDictionary(...)` em listas vindas de API externa ou sem garantia de unicidade sem `.DistinctBy(...)` antes.
  - Não faça cast `(int)g.IgdbId` sem validar `g.IgdbId > 0 && g.IgdbId <= int.MaxValue` quando o dado puder vir do banco/externo.
  - Não use `GroupBy(...).Select(g => g.First())`; use `.DistinctBy(...)`.
  - Não use `Array.Empty<T>()` nem `new List<T>()` vazios quando `[]` couber.
- **Não edite testes para mascarar bug:** Se um teste falhar após uma mudança, corrija o código de produção ou explique o conflito de contrato em até 3 linhas antes de alterar qualquer teste.

### Remoção Completa de Feature/UI (Frontend)

Ao remover um botão, toggle, modal, seção ou opção visual, **não pare no JSX**. No mesmo passo, rastreie e apague tudo que existia exclusivamente para aquilo:

1. **Busca global obrigatória:** Antes de finalizar, faça `grep`/busca no repositório pelo nome do componente, prop, handler, constante, classe CSS e chave de storage relacionados.
2. **Checklist de limpeza em cascata (Frontend):**
   - JSX / componente / ícone (e imports que ficaram órfãos).
   - Props passadas de componentes pais e callbacks (`onChange...`, `onToggle...`, `onSelect...`).
   - Estado local (`useState`), `useMemo`, `useEffect`, refs e campos em Context/hooks (ex.: `AppWorkspaceContext`).
   - Tipos, interfaces, unions e enums usados apenas por essa feature.
   - Helpers, constantes, paletas/listas de opções e chaves em `localStorage` / `sessionStorage`.
   - Classes CSS, `@keyframes`, tokens/variáveis em `.css` ou config do Tailwind usados exclusivamente por esse visual.
   - Chamadas HTTP/services/mocks em testes que só testavam a feature removida.
3. **Contrato com o Backend:** Se a remoção deixar um campo, DTO, endpoint ou coluna no banco sem nenhum consumidor no frontend, **avise explicitamente** no checkpoint final listando o que sobrou no backend — só apague lá também se for pedido ou se fizer parte da tarefa.
4. **Validação:** Após limpar, rode `bun run build` (e os testes afetados) e confirme que não há imports, variáveis ou exports não utilizados.
