-- Conversas de grupos do WhatsApp
alter table public.chat_conversations
  add column if not exists is_group boolean not null default false;

-- Nome de quem escreveu a mensagem (usado em grupos)
alter table public.chat_messages
  add column if not exists sender_name text;

update public.chat_conversations set is_group = true where remote_jid like '%@g.us';
