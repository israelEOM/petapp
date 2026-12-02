-- What Pipoca remembers about the pet ("O que o Pipoca sabe"): one row per fact, editable by
-- anyone who can log (owner, caregivers, active sitters); everyone in the family reads them.
-- edited_at is the phone's edit time, so the newest edit wins on every phone.

create table public.pet_facts (
  pet_id uuid not null references public.pets (id) on delete cascade,
  fact_id text not null check (fact_id in ('toy', 'food', 'allergies', 'vet', 'fears', 'loves')),
  value text not null default '' check (char_length(value) <= 200),
  edited_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null default auth.uid(),
  updated_at timestamptz not null default now(),
  primary key (pet_id, fact_id)
);
create trigger pet_facts_touch before update on public.pet_facts for each row execute function public.touch_updated_at();

-- A phone that was offline must not overwrite a newer edit made elsewhere.
create function public.keep_newest_fact() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.edited_at < old.edited_at then
    return old;
  end if;
  new.updated_by := auth.uid();
  return new;
end;
$$;
create trigger pet_facts_newest before update on public.pet_facts for each row execute function public.keep_newest_fact();

alter table public.pet_facts enable row level security;
create policy "facts: members read" on public.pet_facts for select to authenticated using (public.is_pet_member(pet_id));
create policy "facts: loggers add" on public.pet_facts for insert to authenticated with check (public.can_log(pet_id));
create policy "facts: loggers edit" on public.pet_facts for update to authenticated
  using (public.can_log(pet_id)) with check (public.can_log(pet_id));

alter publication supabase_realtime add table public.pet_facts;
