# Spearow — Invariantes de Autenticação e Segurança

Este documento define a arquitetura de autenticação já implementada no Spearow.
**REGRA ZERO:** Nunca refatore, substitua ou "simplifique" os mecanismos abaixo sem solicitação explícita.

---

## 1. Backend (.NET 10 / C#) — Contratos Imutáveis

- **Localização:**
  - Endpoints: `backend/src/Api/Endpoints/AuthEndpoints.cs` (grupo `/api/auth`).
  - Tokens & Crypto: `backend/src/Infrastructure/Security/AuthTokenService.cs`.
  - Entidades: `backend/src/Domain/Entities/User.cs` e `backend/src/Domain/Entities/SecurityAndSocialEntities.cs`.
- **Rate Limiting:** Todos os endpoints sob `/api/auth` DEVEM permanecer protegidos pela política `auth-strict`.
- **Hashing de Senhas:** Usar exclusivamente `IPasswordHasher<User>` (`VerifyHashedPassword`). **PROIBIDO** introduzir BCrypt, Argon2 manual ou MD5/SHA para senhas.
- **Verificação de E-mail:**
  - `POST /api/auth/register` cria usuário via `User.Create`, gera `EmailVerificationToken` (expiração: 24h) persistido como **hash SHA-256** e dispara via `IEmailSender`.
  - `POST /api/auth/login` **DEVE** bloquear contas com `EmailConfirmed == false` retornando HTTP `403 Forbidden`.
- **Access Token (JWT):** Gerado por `AuthTokenService.cs` com expiração curta de **15 minutos**. Trafega apenas no corpo JSON da resposta e no header `Authorization: Bearer <token>`.
- **Refresh Token & Cookie:**
  - Expiração de **14 dias**, armazenado exclusivamente no cookie `spearow_refresh` com flags `HttpOnly`, `Secure` e `SameSite=Strict`.
  - **Refresh Token Rotation (`POST /api/auth/refresh`):** Cada uso invalida o token anterior e emite um novo. Se um token já revogado for reutilizado (replay attack), **revogar imediatamente toda a família de tokens** do usuário.
  - **Logout (`POST /api/auth/logout`):** Revoga a família ativa no banco e expira o cookie `spearow_refresh`.
- **Chaves Primárias:** Novas entidades de segurança/usuário devem usar `Guid.CreateVersion7()`.

---

## 2. Frontend (React + TypeScript + Bun) — Contratos Imutáveis

- **Armazenamento de Token (CRÍTICO):**
  - `frontend/src/app/AuthContext.tsx` mantém `accessToken` e `player` **exclusivamente em memória (React state)**.
  - **ESTRITAMENTE PROIBIDO** usar `localStorage`, `sessionStorage` ou cookies acessíveis via JS (`document.cookie`) para guardar `accessToken`, `refreshToken` ou dados sensíveis de sessão.
- **Comunicação HTTP (`frontend/src/shared/api/apiClient.ts`):**
  - Toda requisição para `/api/auth/*` (especialmente `/refresh`, `/login` e `/logout`) **DEVE** enviar `credentials: "include"` para o navegador trafegar o cookie `spearow_refresh`.
  - O header `Authorization: Bearer <token>` já é injetado centralmente em `apiClient.ts`. Não duplicar headers de auth manualmente nos componentes.
- **Bootstrap de Sessão (`frontend/src/app/AuthContext.tsx`):**
  - Ao inicializar, o `AuthProvider` tenta restaurar a sessão com `apiClient.refreshToken()` (`POST /api/auth/refresh`, `credentials: "include"`). Em caso de falha (visitante não logado), limpa a sessão silenciosamente, sem travar a UI.

---

## 3. Regras para Implementação da UI de Auth (Pendente)

Ao criar telas/modais de **Login**, **Cadastro**, **Confirmação de E-mail** e botão de **Logout**:

1. **Login (`POST /api/auth/login`):** Tratar HTTP `403` exibindo aviso claro de que o e-mail ainda não foi confirmado (não tratar como "senha incorreta"). Salvar o `accessToken` retornado apenas no `AuthContext` em memória.
2. **Cadastro (`POST /api/auth/register`):** Não autenticar automaticamente após o registro; instruir o usuário a verificar o e-mail.
3. **Confirmação (`POST /api/auth/confirm-email`):** Ler o token da query string da URL, enviar ao endpoint e redirecionar/abrir modal de login após sucesso.
4. **Logout (`POST /api/auth/logout`):** Chamar o endpoint com `credentials: "include"` antes de limpar o estado em memória do `AuthContext` (para garantir a revogação da família no banco e remoção do cookie `spearow_refresh`).
5. **Interceptor de 401 (se adicionado):** Ao receber `401 Unauthorized` em rotas protegidas, tentar uma única chamada a `POST /api/auth/refresh` com mutex/lock (evitar race condition de múltiplos refreshes simultâneos que disparariam a detecção de reuso e revogariam a família de tokens).
