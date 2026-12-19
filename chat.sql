-- شغّل بعد schema.sql (أو استخدم supabase-chat-schema.sql الأحدث):
-- الدردشة المباشرة الفورية والمجموعات البحثية وحسابات المؤسسات

-- 1. توسيع جدول الملفات الشخصية بأنواع الحسابات (طالب / مؤسسة) وحماية الأعمدة الحساسة
alter table if exists profiles
  add column if not exists account_type text not null default 'student' check (account_type in ('student', 'institution')),
  add column if not exists institution_category text,
  add column if not exists institution_verified boolean not null default false,
  add column if not exists welcome_message text check (welcome_message is null or length(welcome_message) <= 500),
  add column if not exists quick_replies jsonb not null default '[]'::jsonb;

revoke update on profiles from authenticated;
grant update(name, bio, field, university, avatar_url) on profiles to authenticated;

-- 2. الجداول الأساسية للدردشة الفورية
create table if not exists conversations(
  id uuid primary key default gen_random_uuid(),
  kind text not null check(kind in('dm','group','institution')),
  category text not null default 'general' check(category in('general','inquiry','service','official_announcement')),
  title text check(title is null or length(title)<=100),
  is_public boolean not null default false,
  institution_id uuid references profiles(id) on delete set null,
  welcome_message text check(welcome_message is null or length(welcome_message)<=500),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  last_message_preview text
);

create table if not exists conversation_members(
  conversation_id uuid not null references conversations on delete cascade,
  user_id uuid not null references profiles on delete cascade,
  role text not null default 'member' check(role in('member','admin','moderator')),
  joined_at timestamptz not null default now(),
  last_read_at timestamptz not null default now(),
  primary key(conversation_id, user_id)
);

create index if not exists idx_conversation_members_user_id on conversation_members(user_id);
create index if not exists idx_conversation_members_conv_user on conversation_members(conversation_id, user_id);

create table if not exists messages(
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations on delete cascade,
  user_id uuid not null default auth.uid() references profiles on delete cascade,
  body text not null check(length(trim(body)) between 1 and 2000),
  msg_type text not null default 'text' check(msg_type in('text','quick_reply','welcome','announcement')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_messages_conversation_created_at on messages(conversation_id, created_at);
create index if not exists idx_messages_user_id on messages(user_id);

create or replace function is_conversation_member(cid uuid)
returns boolean language sql security definer stable set search_path=public as
$$ select exists(select 1 from conversation_members where conversation_id=cid and user_id=auth.uid()) $$;

create or replace function is_conversation_admin(cid uuid)
returns boolean language sql security definer stable set search_path=public as
$$ select exists(select 1 from conversation_members where conversation_id=cid and user_id=auth.uid() and role='admin') $$;

alter table conversations enable row level security;
alter table conversation_members enable row level security;
alter table messages enable row level security;

revoke update on conversations from authenticated;
grant update(title, category, is_public, welcome_message) on conversations to authenticated;

revoke update on conversation_members from authenticated;
grant update(last_read_at) on conversation_members to authenticated;

create policy "conv read" on conversations for select to authenticated
  using(is_conversation_member(id) or (kind='group' and is_public));
create policy "conv update" on conversations for update to authenticated
  using(is_conversation_admin(id)) with check(is_conversation_admin(id));
create policy "mem read" on conversation_members for select to authenticated
  using(is_conversation_member(conversation_id));
create policy "mem update self" on conversation_members for update to authenticated
  using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy "mem leave" on conversation_members for delete to authenticated
  using(user_id=auth.uid());
create policy "msg read" on messages for select to authenticated
  using(is_conversation_member(conversation_id));
create policy "msg send" on messages for insert to authenticated
  with check(
    user_id=auth.uid()
    and is_conversation_member(conversation_id)
    and msg_type in ('text', 'quick_reply')
    and metadata = '{}'::jsonb
  );
create policy "msg del" on messages for delete to authenticated
  using(user_id=auth.uid() and is_conversation_member(conversation_id));

create or replace function touch_conv() returns trigger language plpgsql security definer set search_path=public as $$
begin
  update conversations set last_at=new.created_at, last_message_preview=left(trim(new.body), 160) where id=new.conversation_id;
  return new;
end $$;

drop trigger if exists msg_touch on messages;
create trigger msg_touch after insert on messages for each row execute function touch_conv();

alter publication supabase_realtime add table messages, conversations, conversation_members;
