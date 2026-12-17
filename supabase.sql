create table if not exists public.celengan_sync (
  code_hash text primary key,
  data jsonb not null,
  version bigint not null default 1,
  updated_at timestamptz not null default now()
);
-- tabel dikunci total, akses hanya lewat dua fungsi di bawah
alter table public.celengan_sync enable row level security;
revoke all on public.celengan_sync from anon, authenticated;

create or replace function public.celengan_get(p_code text)
returns table (data jsonb, version bigint)
language sql security definer set search_path = '' as $$
  select s.data, s.version from public.celengan_sync s
  where s.code_hash = encode(sha256(convert_to(p_code, 'UTF8')), 'hex');
$$;

create or replace function public.celengan_save(p_code text, p_data jsonb, p_expected bigint)
returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  h text := encode(sha256(convert_to(p_code, 'UTF8')), 'hex');
  v bigint;
begin
  if length(p_code) < 20 or octet_length(p_data::text) > 3000000 then
    raise exception 'data tidak valid';
  end if;
  if p_expected = 0 then
    insert into public.celengan_sync (code_hash, data) values (h, p_data)
    on conflict (code_hash) do nothing returning version into v;
  else
    update public.celengan_sync s set data = p_data, version = s.version + 1, updated_at = now()
    where s.code_hash = h and s.version = p_expected returning s.version into v;
  end if;
  return v;
end $$;

grant execute on function public.celengan_get(text) to anon;
grant execute on function public.celengan_save(text, jsonb, bigint) to anon;
