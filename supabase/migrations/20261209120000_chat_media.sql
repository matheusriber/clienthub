-- Mídia das mensagens (áudios, imagens, vídeos, documentos) guardada no Supabase Storage.
alter table public.chat_messages
  add column if not exists media_path text,
  add column if not exists media_mime text;

-- Bucket privado: o navegador só acessa via URL assinada.
insert into storage.buckets (id, name, public, file_size_limit)
values ('chat-media', 'chat-media', false, 16777216)
on conflict (id) do nothing;

-- Quem pode ver as conversas do workspace pode ler os arquivos da pasta dele (<workspace_id>/...).
drop policy if exists chat_media_select on storage.objects;
create policy chat_media_select on storage.objects
for select to authenticated
using (
  bucket_id = 'chat-media'
  and public.member_has_permission(((storage.foldername(name))[1])::uuid, 'chat.view')
);
