Atue como arquiteto de software e engenheiro de infra sênior e faça uma AUDITORIA SOMENTE LEITURA (read-only) da arquitetura e infraestrutura do Spearow.

Regras:

- NÃO edite, crie ou delete nenhum arquivo nesta etapa.
- Seja direto, técnico e crítico: se uma escolha arquitetural estiver mal aplicada ou for over-engineering para o tamanho do projeto, aponte com clareza.
- Classifique por severidade/impacto: CRÍTICO, ALTO, MÉDIO, BAIXO.

Verifique estes pontos:

1. Clean Architecture & Vertical Slices (no backend .NET 10):

- Mapeie a estrutura atual de pastas/projetos e verifique se a divisão entre camadas (Domain, Application, Infrastructure, API/Web) e Vertical Slices está coerente e bem apresentada — sem vazamento de responsabilidade.
- Procure:
  - Regra de negócio vazando para endpoints Minimal API ou controllers.
  - `DbContext`/EF Core ou detalhes de SQLite/HTTP vazando para o Domain.
  - Abstrações inúteis (repositórios genéricos redundantes em cima do EF Core, interfaces com uma única implementação sem necessidade real) ou acoplamento indevido entre slices diferentes.
  - Contratos/DTOs bem separados das entidades de banco.
- Avalie se a documentação (`README.md`, `AGENTS.md`, `CLAUDE.md`) reflete a arquitetura real que está no código ou se há divergência.

2. Infraestrutura, Docker e Nginx:

- Audite `Dockerfile` e `docker-compose.yml`: execução como usuário non-root, filesystem read-only onde viável, healthchecks, volumes persistentes do SQLite (`/app/data/spearow.db`), ausência de portas expostas desnecessariamente e segregação de rede (`nginx_master`).
- Verifique se o Nginx (se estiver no repo) possui headers básicos de segurança (`X-Content-Type-Options`, `X-Frame-Options`, CSP, limites de body) e configuração correta de proxy/cookies.
- Cheque workflows do GitHub Actions (CI/CD): se rodam testes antes do deploy, se gerenciam segredos corretamente e se não há passo redundante ou frágil.

Formato de saída:

1. Resumo honesto da maturidade arquitetural atual (o que está bem feito vs. o que está torto ou incompleto).
2. Lista objetiva: `[Severidade] Arquivo/Pasta — Problema — Impacto — Correção sugerida`.
3. Top 5 melhorias prioritárias (sem sugerir reescrita total).
