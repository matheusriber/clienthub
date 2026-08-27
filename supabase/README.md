# Supabase — ClientHub

## 1. Aplicar migration

Como o ambiente local não possui Docker/CLI configurado, aplique a migration manualmente:

1. Abra o [SQL Editor](https://supabase.com/dashboard/project/bqumtfdqkxtrlurqjzoq/sql/new) do projeto.
2. Cole e execute o conteúdo de `supabase/migrations/20250826190000_initial_schema.sql`.

## 2. Auth URLs

No dashboard **Authentication → URL Configuration**:

| Campo | Valor |
|-------|-------|
| Site URL | `https://clienthub.space` |
| Redirect URLs | `http://localhost:8080/**`, `https://clienthub.space/**`, `http://localhost:8080/redefinir-senha`, `https://clienthub.space/redefinir-senha` |

O frontend chama:

```ts
supabase.auth.resetPasswordForEmail(email, {
  redirectTo: `${window.location.origin}/redefinir-senha`,
})
```

Em produção o link deve resultar em `https://clienthub.space/redefinir-senha`.

## 3. Variáveis de ambiente

### Desenvolvimento (`.env.local`, não versionado)

```env
VITE_SUPABASE_URL=https://bqumtfdqkxtrlurqjzoq.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
VITE_APP_URL=http://localhost:8080
```

### Netlify (produção)

Configure as mesmas chaves `VITE_*` no painel do Netlify.

**Nunca** use:

- `service_role` / secret key no frontend
- `VITE_RESEND_API_KEY` (exporia a chave no bundle)

## 4. Resend como SMTP do Supabase Auth (produção)

Arquitetura:

```text
ClientHub (React)
  → supabase.auth.resetPasswordForEmail / invite
  → Supabase Auth (tokens + templates)
  → Resend SMTP
  → caixa do usuário
```

O frontend **não** chama a API do Resend para recuperação de senha.

### 4.1 Preferência: integração nativa

1. Abra o projeto no [Supabase Dashboard](https://supabase.com/dashboard/project/bqumtfdqkxtrlurqjzoq).
2. Vá em **Integrations** (ou **Project Settings → Integrations**).
3. Procure **Resend**.
4. Conecte a conta Resend e autorize o projeto.
5. Confirme que o custom SMTP passou a apontar para o Resend.

Se a integração não estiver disponível na sua conta, use o SMTP manual abaixo.

### 4.2 SMTP manual (fallback)

Em **Project Settings → Authentication → SMTP Settings** (ou **Auth → SMTP**):

| Campo | Valor |
|-------|-------|
| Enable Custom SMTP | ON |
| Sender email | `no-reply@clienthub.space` |
| Sender name | `ClientHub` |
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` |
| Password | API Key do Resend (`re_...`) |

A API Key fica **somente** no painel Supabase (ou como secret de Edge Function). Nunca no frontend.

### 4.3 Domínio no Resend

1. Crie conta em [resend.com](https://resend.com).
2. **Domains → Add Domain** → `clienthub.space`.
3. Copie **exatamente** os registros DNS que o Resend mostrar (SPF, DKIM e demais).
4. Adicione esses registros no provedor DNS de `clienthub.space`.
5. Aguarde verificação no painel Resend (Status: Verified).
6. Só então use o remetente `ClientHub <no-reply@clienthub.space>`.

**Não invente registros DNS** — use os valores do painel Resend.

### 4.4 Templates em português

Edite em **Authentication → Email Templates**.

Conteúdo pronto em [`email-templates.md`](./email-templates.md):

- Reset Password — assunto: `Redefina sua senha no ClientHub`
- Invite — assunto: `Você foi convidado para o ClientHub`
- Confirm signup — assunto: `Confirme seu cadastro no ClientHub`

### 4.5 Observabilidade (quando o usuário diz “não recebi”)

No painel Resend → **Emails**, verifique o status:

| Status | Significado |
|--------|-------------|
| `sent` | Aceito pelo Resend |
| `delivered` | Aceito pelo provedor do destinatário |
| `delivery_delayed` | Atraso transitório |
| `bounced` | Endereço inválido / rejeitado |
| `complained` | Marcado como spam |
| `failed` | Falha de envio |

Checklist de diagnóstico:

1. ClientHub chamou `resetPasswordForEmail`? (Network do browser / logs)
2. Supabase aceitou? (sem erro na resposta Auth)
3. E-mail aparece no Resend?
4. Status `delivered` mas usuário não vê → spam / pasta promoções
5. Não aparece no Resend → SMTP do Supabase não está no Resend

## 5. Edge Function `invite-member`

```bash
supabase functions deploy invite-member
supabase secrets set APP_URL=https://clienthub.space
```

Secrets já disponíveis no runtime: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`.

O convite usa `auth.admin.inviteUserByEmail` — o e-mail sai pelo **mesmo SMTP Resend** configurado no Auth. Não envie um segundo e-mail paralelo pelo Resend API.

## 6. Fluxo de recuperação de senha (frontend)

```text
/recuperar-senha
  → resetPasswordForEmail(redirectTo=/redefinir-senha)
  → e-mail ClientHub (Resend)
  → clique no link
  → /redefinir-senha + evento PASSWORD_RECOVERY
  → formulário de nova senha
  → updateUser({ password })
  → signOut
  → /login
```

Estados no `DataContext`:

- `isPasswordRecovery` — sessão temporária de recovery (não é login normal)
- `recoverySessionReady` — sessão de recovery utilizável
- `isAuthenticated` — **false** durante recovery (evita ir para `/app`)

Guards (`RequireAuth`, Login, Cadastro) redirecionam recovery para `/redefinir-senha`, nunca para `/recuperar-senha` automaticamente.

Link inválido/expirado: a página `/redefinir-senha` mostra CTA explícito para solicitar novo link.

## 7. RLS

Todas as tabelas tenant-scoped usam `member_has_permission(workspace_id, '<permission>')`.

---

## Ações manuais necessárias

### A) Resend

1. Criar conta em https://resend.com
2. **Domains → Add** → `clienthub.space`
3. Copiar registros DNS do Resend e publicar no DNS do domínio
4. Esperar status **Verified**
5. **API Keys → Create** → copiar `re_...` (guardar fora do Git)
6. (Opcional) Integrar via Supabase Integrations → Resend

### B) Supabase Auth + SMTP

1. **Authentication → URL Configuration**
   - Site URL: `https://clienthub.space`
   - Redirect URLs: incluir `https://clienthub.space/**` e `http://localhost:8080/**`
2. **SMTP Settings**
   - Enable Custom SMTP
   - Sender: `no-reply@clienthub.space` / name `ClientHub`
   - Host `smtp.resend.com`, port `465`, user `resend`, password = API key
3. **Email Templates** — colar conteúdos de `email-templates.md`
4. Testar: solicitar recuperação → abrir e-mail → `/redefinir-senha` → nova senha → login

### C) Netlify

1. Variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`
2. Sem secrets Resend / service role
3. Redeploy após alterar env
