# Spearow — Regras Visuais (HUD / Pixel Futurista)

- **Proibido visual de planilha/BI:** Nunca crie fileiras de caixas retangulares com `rounded-2xl` e bordas uniformes para exibir métricas isoladas. Agrupe telemetria em barras compactas inline ou badges HUD.
- **Geometria HUD:** Use cantos retos (`rounded-none` ou `rounded-sm`) combinados com marcadores de canto (`border-l-2 border-cyan-400`) ou `clip-path: polygon(...)` nos botões principais e cards de destaque.
- **Hierarquia Poster-First:** Em qualquer lista ou grade de jogos, a capa (`aspect-[3/4]`, `object-cover`) deve dominar no mínimo 65% da área visual do card. Nunca reduza a capa a um ícone lateral pequeno ao lado de uma caixa de texto vazia.
- **Profundidade e Luz:** Use fundo `#06070A` com grid sutil, superfícies em `#0D1017` com `border-white/[0.08]`. Sem blur, glow, degradês, sombras coloridas ou caixas envolvendo blocos: o destaque vem de capas grandes, alinhamento e tipografia legível.
- **Tipografia Estrita:** Títulos curtos e badges em `Pixelify Sans`; durações e datas em `JetBrains Mono` (`tabular-nums`); notas de checkpoint e parágrafos sempre em `Inter` para legibilidade.
