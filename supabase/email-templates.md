# Templates de e-mail — ClientHub (Supabase Auth)

Copie estes templates em **Authentication → Email Templates** no dashboard do Supabase.

Remetente recomendado (após Resend + DNS):

```text
ClientHub <no-reply@clienthub.space>
```

---

## Reset Password

**Subject**

```text
Redefina sua senha no ClientHub
```

**Body**

```html
<h2>Redefina sua senha</h2>

<p>Olá,</p>

<p>
  Recebemos uma solicitação para redefinir a senha da sua conta no ClientHub.
</p>

<p>
  <a href="{{ .ConfirmationURL }}">Criar nova senha</a>
</p>

<p>
  Se você não solicitou essa alteração, pode ignorar este e-mail.
</p>

<p>
  Equipe ClientHub
</p>
```

---

## Invite

**Subject**

```text
Você foi convidado para o ClientHub
```

**Body**

```html
<h2>Bem-vindo ao ClientHub</h2>

<p>
  Você recebeu acesso ao ClientHub.
</p>

<p>
  Clique abaixo para ativar sua conta e criar sua senha.
</p>

<p>
  <a href="{{ .ConfirmationURL }}">Ativar minha conta</a>
</p>

<p>
  Equipe ClientHub
</p>
```

---

## Confirm signup

**Subject**

```text
Confirme seu cadastro no ClientHub
```

**Body**

```html
<h2>Confirme seu cadastro</h2>

<p>Olá,</p>

<p>
  Obrigado por se cadastrar no ClientHub. Confirme seu e-mail para ativar a conta.
</p>

<p>
  <a href="{{ .ConfirmationURL }}">Confirmar e-mail</a>
</p>

<p>
  Equipe ClientHub
</p>
```

Use sempre `{{ .ConfirmationURL }}` — não construa tokens manualmente.
