-- =========================================================
-- VALORANT COACH - VERİTABANI ŞEMASI
-- Supabase Dashboard > SQL Editor içine yapıştırıp Run de.
-- =========================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, display_name)
  values (new.id, new.email, split_part(new.email, '@', 1));
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  storage_path text not null,
  video_type text not null check (video_type in ('clip', 'full_match')),
  original_filename text,
  status text not null default 'pending' check (status in ('pending', 'processing', 'done', 'insufficient', 'error')),
  summary text,
  key_mistakes jsonb,
  improvement_tips jsonb,
  error_message text,
  created_at timestamptz not null default now()
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references public.videos(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now()
);

-- =========================================================
-- ROW LEVEL SECURITY: her kullanıcı sadece kendi verisini görür.
-- Admin kontrolü burada değil, edge function'larda yapılır.
-- =========================================================

alter table public.profiles enable row level security;
alter table public.videos enable row level security;
alter table public.chat_messages enable row level security;

create policy "profil: kendi profilini görebilir"
  on public.profiles for select
  using (auth.uid() = id);

create policy "video: kendi videolarını görebilir"
  on public.videos for select
  using (auth.uid() = user_id);

create policy "video: kendi videosunu ekleyebilir"
  on public.videos for insert
  with check (auth.uid() = user_id);

create policy "chat: kendi mesajlarını görebilir"
  on public.chat_messages for select
  using (auth.uid() = user_id);

-- =========================================================
-- STORAGE
-- =========================================================

insert into storage.buckets (id, name, public)
values ('match-videos', 'match-videos', false)
on conflict (id) do nothing;

create policy "storage: kullanıcı kendi klasörüne yükleyebilir"
  on storage.objects for insert
  with check (
    bucket_id = 'match-videos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "storage: kullanıcı kendi dosyasını görebilir"
  on storage.objects for select
  using (
    bucket_id = 'match-videos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- =========================================================
-- ADMIN YAPMA: panelden değil, SQL Editor'den manuel yapılır.
--   update public.profiles set is_admin = true where email = 'seninmail@ornek.com';
-- =========================================================
