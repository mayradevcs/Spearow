# Spearow — Regras de Negócio e Domínio

Este documento define o comportamento funcional obrigatório do Spearow. Nenhuma feature nova pode violar estas regras.

---

## 1. Identidade do Produto (O que é PROIBIDO)

- **Zero Sistema de Avaliação:** É estritamente proibido implementar notas numéricas, estrelas (1–5), porcentagens de aprovação, likes/curtidas ou resenhas longas em jogos ou sessões.
- **Zero Cronômetro ao Vivo:** Não existe timer em tempo real (`StartedAt` / `EndedAt` em aberto) nem heartbeat de sessão ativa. Todo registro de tempo é feito **manualmente após a jogatina**.
- **Foco em Campanhas (um jogador ou cooperativo):** O domínio gira em torno de progressão narrativa e estante pessoal (`Backlog`, `Jogando Agora`, `Zerados`), não em partidas competitivas. Campanhas cooperativas (ex.: _It Takes Two_) entram; jogos que a IGDB marca só como multiplayer/online ficam de fora da vitrine, da busca e do cadastro. Sem `game_modes` na IGDB, o jogo passa.
- **Plataforma:** `Quero Jogar` não tem plataforma (texto vazio). Ela é obrigatória ao passar para `Jogando Agora`, `Pausado` ou `Zerado`, inclusive na primeira sessão registrada.

---

## 2. Registro de Sessão e Seletor Radial (Frontend + Backend)

- **Input de Duração (Relógio Visual):**
  - No frontend, a duração é selecionada via **seletor radial SVG interativo** (arrastar o ponteiro/bolinha para acumular tempo) acompanhado de atalhos rápidos (`+30m`, `+1h`, `+2h`, `+3h`).
  - **Snap obrigatório de 15 minutos:** O incremento mínimo é de 15 em 15 minutos (`15m`, `30m`, `45m`, `1h`...).
  - **Validação no Backend:** `DurationMinutes` deve ser um inteiro entre `15` (15 min) e `1440` (24 horas).
- **Diário de Bordo Curto (`CheckpointNote`):**
  - Funciona como um _save slot_ textual rápido para lembrar onde o jogador parou na história (ex: _"Cheguei no hospital e peguei a chave"_).
  - **Limite rígido de 140 caracteres** no input HTML (`maxLength={140}`), na validação do DTO da Minimal API e na constraint `.HasMaxLength(140)` do EF Core.

---

## 3. Efeitos Colaterais na Estante (`UserGames`)

- **Entrada Padrão na Estante (`UserGame.CreateInWantToPlay`):**
  - O status padrão de um jogo adicionado à estante é **`Quero Jogar`** (`WantToPlay`), mas o usuário pode escolher outro (inclusive `Jogando Agora` ou `Zerados`) sem ter sessão registrada. Jogos ainda não lançados só aceitam `Quero Jogar`.
- **Promoção Automática ao Gravar Sessão (`UserGame.OnSessionRecorded`):**
  - A promoção **automática** para **`Jogando Agora`** (`Playing`) ocorre quando um jogo em `Quero Jogar` recebe uma sessão efetivamente gravada no banco.
  - Se o usuário registrar uma sessão para um jogo que ainda não estava na estante: criar primeiro em `Quero Jogar` (`CreateInWantToPlay`) e, na mesma transação em que a sessão é gravada, chamar `OnSessionRecorded` para promover para `Jogando Agora`.
  - **Proteção de Jogo Zerado:** Se o jogo já estiver em **`Zerados`** (`Completed`), gravar uma nova sessão (replay) **NÃO** pode rebaixar o status de volta para `Jogando Agora`.
- **Último Checkpoint no Card:**
  - Sempre que uma sessão for gravada contendo `CheckpointNote` não vazio, atualizar `LastCheckpointNote` em `UserGames` para exibição direta no card da estante.

---

## 4. Feed Social e Visibilidade

- **Privacidade (implementada; `ProfileVisibility` é a fonte única das regras):**
  - `IsProfilePublic` (default `true`). Perfil privado mostra a um não amigo só o cabeçalho (nome, bio, plataformas, contagens, última sessão) e "Este perfil é privado"; estante, sessões e lista de amigos respondem `404`.
  - Perfil público mostra a um não amigo os favoritos, o "jogando agora", o arquétipo, o nível e a fila `Quero Jogar`, sem notas, runs ou horas.
  - Sessões, linha do tempo e telemetria são do próprio jogador e de amigos aceitos, e só quando `ShowActivityToFriends` está ligado. Desligado, somem também o "jogando agora" e a última sessão para os outros.
  - A lista de amigos segue `FriendListVisibility`. Descoberta e pedidos de amizade seguem `IsListedInDiscover` e `AllowFriendRequests`.
  - Nenhum endpoint novo pode expor atividade a anônimos ou não amigos.
- **Formato do Feed:**
  - Exibe sessões individuais concluídas ordenadas pela data mais recente (`PlayedAt DESC`), mostrando: usuário, capa/título do jogo, duração exata registrada (ex: `2h`, `1h 30m`), tempo relativo desde o registro (ex: `há 2 dias`, via `Intl.RelativeTimeFormat('pt-BR')`) e o `CheckpointNote` (se houver).
