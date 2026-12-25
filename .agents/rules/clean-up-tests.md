Auditoria EXAUSTIVA em modo SOMENTE LEITURA de TODOS os arquivos de teste (`backend/src/tests/` e `frontend/tests/`). NÃO edite nem apague nada.

### MECANISMO OBRIGATÓRIO (LISTA DE PRESENÇA)

1. Execute `git ls-files backend/src/tests frontend/tests`.
2. Leia **TODOS** os arquivos de teste por completo.
3. Liste cada arquivo na Lista de Presença final.

### CRITÉRIO DE LIXO EM TESTE

Um teste só presta se **quebrar quando uma regra real de negócio quebrar**. Marque como `LIXO` ou `REVISAR` qualquer teste que:

- Seja vazio, use `Assert.Pass()`, `Assert.True(true)`, `Skip`/`Ignore` ou não faça asserção relevante.
- Só teste getter/setter, construtor trivial, valor default de DTO/record ou comportamento interno do próprio EF Core / ASP.NET / React.
- Teste apenas um mock retornando o próprio mock que o teste configurou (tautologia).
- Seja duplicado de outro teste cobrindo exatamente o mesmo cenário com nome diferente.
- Dependa de arquivo `.db` físico do repo, internet externa, data/hora hardcoded quebrável ou ordem de execução.
- Tenha ficado defasado em relação ao domínio atual (ex.: testando funcionalidade removida como horas jogadas, nota numérica, emoji ou jogos competitivos).

### FORMATO DA RESPOSTA

1. **Tabela de Testes Inúteis / Suspeitos:**
   `| Arquivo:Linha | Nome do Teste | Por que é lixo/redundante | Ação (REMOVER / MESCLAR / REESCREVER) |`
2. **Lista de Presença Completa:**
   `| Arquivo | Total de testes | Úteis | Suspeitos/Lixo |`
