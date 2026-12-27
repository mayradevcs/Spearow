Atue como engenheiro sênior de frontend (React, TypeScript, Tailwind CSS v4, Bun) e faça uma AUDITORIA SOMENTE LEITURA (read-only) no frontend do Spearow.

Regras:

- NÃO edite, crie ou delete nenhum arquivo nesta etapa.
- Cite apenas problemas concretos encontrados no código real (sem listas genéricas).
- Não altere nem sugira reescrever textos/labels ou paleta Flat HUD (`#0B0F17`, `#8B5CF6`, `#38BDF8`).
- Use `bun` apenas se precisar rodar algum comando de inspeção (nunca `npm` ou `yarn`).
- Classifique por severidade: CRÍTICO, ALTO, MÉDIO, BAIXO.

Verifique estes pontos:

1. Segurança no Cliente:

- Confirme que nenhum token JWT/refresh é gravado em `localStorage` ou `sessionStorage` (access token apenas em memória).
- Procure uso de `dangerouslySetInnerHTML`, URLs dinâmicas sem sanitização (`javascript:` em `href`/`src`) ou dados sensíveis expostos no bundle/logs de console.
- Confira o centralizador HTTP (interceptor/fetch wrapper): como está tratando `401` e refresh token simultâneo (ex.: evitar loop ou race condition em múltiplas requisições paralelas).

2. Performance e UX Técnica:

- Procure `useEffect` fazendo fetch duplicado, sem `AbortController`/cleanup ou gerando re-renders desnecessários.
- Verifique listas grandes sem paginação/virtualização e capas/imagens sem `loading="lazy"`, `decoding="async"` ou proporção/dimensão definida (layout shift).
- Identifique problemas de overflow/layout quebrado em títulos longos (falta de `min-w-0` / `truncate`).

3. Higiene e Manutenibilidade:

- Aponte código morto, componentes inchados demais que deveriam ser divididos e dependências sem uso no `package.json`.
- Cheque uso de `any` ou casts forçados no TypeScript que escondem erro de contrato com a API.

Formato de saída:
`[Severidade] Arquivo:Linha — Problema — Impacto — Correção sugerida`
Ao final, liste no máximo os 5 itens de maior retorno imediato.
