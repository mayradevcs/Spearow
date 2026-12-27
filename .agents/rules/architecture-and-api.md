# Spearow — Regras de Arquitetura e Integração de API

## 1. Arquitetura (Clean Architecture + Vertical Slices)

- **Regra de Dependência (Clean Architecture):**
  - `backend/src/Domain` não pode referenciar EF Core, ASP.NET, bibliotecas HTTP ou `Infrastructure`.
  - Entidades de domínio encapsulam invariantes de negócio (ex: `UserGame.OnSessionRecorded` promove `WantToPlay` para `Playing`, mas nunca altera `Completed`).
  - Todas as chaves primárias novas devem usar `Guid.CreateVersion7()`.
- **Organização por Vertical Slices:**
  - Novas funcionalidades devem ser criadas como fatias verticais autocontidas em `backend/src/Api/Features/<Dominio>/<CasoDeUso>.cs` (ex: `Features/Sessions/LogSession.cs`), contendo `Request`, `Response`, `MapEndpoint` e `HandleAsync`.
  - **PROIBIDO** criar repositórios genéricos (`IRepository<T>`) sobre o EF Core. Injete `AppDbContext` diretamente nas slices.
  - Para consultas de leitura (ex: feed público, estante), usar sempre `.AsNoTracking()` com projeção `.Select(...)` direta para DTOs.

## 2. Domínio do Produto (Restrições Rígidas)

- **Sem Avaliações:** Nunca adicionar notas, estrelas (1-5), likes ou scores em jogos ou sessões.
- **Sem Cronômetro ao Vivo:** O registro de tempo é sempre manual pós-sessão (`DurationMinutes`, inteiro entre 15 e 1440).
- **Diário de Bordo Curto:** `CheckpointNote` tem limite estrito de **140 caracteres** no frontend, DTO e configuração do EF Core.

## 3. Catálogo de Jogos (IGDB API)

- **Isolamento:** O frontend **NUNCA** chama APIs externas de jogos diretamente. Toda busca passa por `GET /api/games/search` no backend.
- **Cache-Aside + Lazy Sync:**
  - O serviço `IgdbCatalogService` (em `Infrastructure`) gerencia o token OAuth2 da Twitch (`client_credentials`) e o cache das buscas via `IMemoryCache`.
  - Jogos só são persistidos na tabela local `Games` quando o usuário adiciona o jogo à estante, registra uma sessão ou o escolhe no onboarding. O feed e os perfis leem exclusivamente do banco local.
