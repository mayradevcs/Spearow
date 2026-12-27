Atue como engenheiro sênior de backend (.NET 10 Minimal APIs, EF Core, SQLite, NUnit) e faça uma AUDITORIA SOMENTE LEITURA (read-only) no backend do Spearow.

Regras:

- NÃO edite, crie ou delete nenhum arquivo nesta etapa.
- Cite apenas problemas concretos encontrados no código real (sem conselhos genéricos).
- Classifique por severidade: CRÍTICO, ALTO, MÉDIO, BAIXO.

Verifique estes pontos:

1. Segurança e Autenticação:

- Valide se o fluxo de JWT + refresh token em cookie segue estritamente `.agents/rules/auth-security.md` (`HttpOnly`, `Secure`, `SameSite=Strict`, rotação/revogação, expiração e ausência de bypass em endpoints privados).
- Procure IDOR em rotas de estante, runs, sessões, diário e amigos: confirme se o `UserId` sempre vem do token JWT autenticado e nunca de parâmetro enviado pelo cliente (body/query/route).
- Cheque validação de entrada, risco de mass assignment, SQL raw (SQL injection), vazamento de stack trace/detalhes internos em erros, CORS permissivo e rate limiting em login/registro/refresh.
- Verifique se há segredos/chaves hardcoded ou algo sensível fora do `.env`/`.gitignore`.

2. Performance e EF Core / SQLite:

- Procure N+1 queries, falta de `.AsNoTracking()` em leituras, falta de `.Select()` (carregando entidade inteira quando só precisa de DTO) e `ToList()` antes de filtrar/paginar.
- Avalie índices no SQLite para as buscas e ordenações mais frequentes (ex.: runs por `UserGameId`, sessões por usuário/data, feed de amigos, catálogo).
- Verifique chamadas externas (ex.: IGDB API) quanto a timeout, cache e propagação de `CancellationToken`.

3. Testes e Consistência:

- Identifique fluxos críticos (auth, concluir run/XP, filtros de estante, feed) sem cobertura NUnit ou com testes frágeis.

Formato de saída:
`[Severidade] Arquivo:Linha — Problema — Impacto — Correção sugerida`
Ao final, liste no máximo os 5 itens de maior retorno imediato.
