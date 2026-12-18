Auditoria EXAUSTIVA em modo SOMENTE LEITURA de TODO o frontend (`frontend/src/`, `frontend/public/` e `frontend/index.html`). NÃO edite nem apague nada.

### MECANISMO OBRIGATÓRIO (LISTA DE PRESENÇA)

1. Primeiro execute `git ls-files frontend/src frontend/public frontend/index.html`.
2. Leia **TODOS** os arquivos `.ts`, `.tsx`, `.css` e `.html` da lista (não pule `frontend/src/features/` nem faça só `grep`).
3. Para todo arquivo em `frontend/public/` e `frontend/src/assets/`, verifique tamanho em KB/MB e confirme se é referenciado em algum lugar do código.
4. **CADA arquivo** da lista DEVE aparecer na tabela de Lista de Presença no final.

### O QUE PROCURAR EM CADA ARQUIVO

- Mocks e dados fake: arrays estáticos de jogos/usuários/estatísticas, `FALLBACK_*`, arquivos `*.mock.*`, JSONs fake.
- Fallbacks silenciosos: blocos `catch` que engolem erro HTTP e devolvem `[]`, `null` ou objeto fake em vez de propagar erro.
- Hardcoded: `localhost`, portas (`5173`, `5000`, etc.), URLs fora de `import.meta.env`, IDs/e-mails de teste, feature flags travadas.
- Código morto: componentes, hooks, contexts, helpers, tipos TS, funções exportadas sem nenhum import real em outro arquivo.
- Assets ruins: qualquer imagem/ícone/SVG/fonte acima de 100 KB, duplicado (ex.: favicon gigante igual a outro PNG) ou sem nenhuma referência no código.
- Restos: `console.log`, `console.debug`, `debugger`, blocos comentados grandes, `TODO`/`FIXME`/`HACK`, copy redundante de versões antigas.

### FORMATO DA RESPOSTA

1. **Tabela de Achados** (ordenada por `ALTO` → `MÉDIO` → `BAIXO`):
   `| Arquivo:Linha | Tipo | Trecho/Evidência | Risco | Ação (REMOVER / CORRIGIR / REVISAR) |`
2. **Lista de Presença Completa:**
   `| Arquivo | Lido por completo? (SIM/NÃO) | Status (LIMPO/ACHADO) |`
