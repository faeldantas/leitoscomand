
-- ============ ENUMS ============
create type public.bed_status as enum ('vacant','occupied','cleaning','isolation');
create type public.sector_type as enum ('critical','infirmary');
create type public.waitlist_priority as enum ('emergency','very_urgent','urgent','standard');
create type public.app_role as enum ('admin','coordinator','nurse');

-- ============ PROFILES ============
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create policy "profiles_select_auth" on public.profiles for select to authenticated using (true);
create policy "profiles_update_own" on public.profiles for update to authenticated using (auth.uid() = id);

-- ============ USER ROLES ============
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique(user_id, role)
);
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create policy "user_roles_select_own" on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));
create policy "user_roles_admin_all" on public.user_roles for all to authenticated
  using (public.has_role(auth.uid(),'admin'))
  with check (public.has_role(auth.uid(),'admin'));

-- ============ NEW USER TRIGGER ============
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email,'@',1)));
  insert into public.user_roles (user_id, role) values (new.id, 'nurse');
  return new;
end;
$$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============ SECTORS ============
create table public.sectors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type public.sector_type not null,
  chief text not null default '',
  created_at timestamptz not null default now()
);
alter table public.sectors enable row level security;
create policy "sectors_select_auth" on public.sectors for select to authenticated using (true);
create policy "sectors_insert_coord" on public.sectors for insert to authenticated
  with check (public.has_role(auth.uid(),'coordinator') or public.has_role(auth.uid(),'admin'));
create policy "sectors_update_coord" on public.sectors for update to authenticated
  using (public.has_role(auth.uid(),'coordinator') or public.has_role(auth.uid(),'admin'));
create policy "sectors_delete_coord" on public.sectors for delete to authenticated
  using (public.has_role(auth.uid(),'coordinator') or public.has_role(auth.uid(),'admin'));

-- ============ BEDS ============
create table public.beds (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  sector_id uuid not null references public.sectors(id) on delete cascade,
  status public.bed_status not null default 'vacant',
  patient_name text,
  patient_age int,
  patient_diagnosis text,
  admission_date timestamptz,
  created_at timestamptz not null default now()
);
alter table public.beds enable row level security;
create policy "beds_select_auth" on public.beds for select to authenticated using (true);
create policy "beds_insert_coord" on public.beds for insert to authenticated
  with check (public.has_role(auth.uid(),'coordinator') or public.has_role(auth.uid(),'admin'));
create policy "beds_update_any_auth" on public.beds for update to authenticated using (true);
create policy "beds_delete_coord" on public.beds for delete to authenticated
  using (public.has_role(auth.uid(),'coordinator') or public.has_role(auth.uid(),'admin'));

-- ============ WAITLIST ============
create table public.waitlist (
  id uuid primary key default gen_random_uuid(),
  patient_name text not null,
  patient_age int not null,
  patient_diagnosis text not null,
  priority public.waitlist_priority not null,
  requested_sector_id uuid not null references public.sectors(id) on delete cascade,
  origin text not null default '',
  note text not null default '',
  waiting_since timestamptz not null default now()
);
alter table public.waitlist enable row level security;
create policy "waitlist_select_auth" on public.waitlist for select to authenticated using (true);
create policy "waitlist_all_auth" on public.waitlist for all to authenticated using (true) with check (true);

-- ============ AUDIT LOGS ============
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  timestamp timestamptz not null default now(),
  action text not null,
  patient text not null default '—',
  detail text not null default '',
  user_id uuid references auth.users(id) on delete set null
);
alter table public.audit_logs enable row level security;
create policy "audit_select_auth" on public.audit_logs for select to authenticated using (true);
create policy "audit_insert_auth" on public.audit_logs for insert to authenticated with check (true);

-- ============ REALTIME ============
alter table public.beds replica identity full;
alter table public.waitlist replica identity full;
alter table public.audit_logs replica identity full;
alter table public.sectors replica identity full;
alter publication supabase_realtime add table public.beds;
alter publication supabase_realtime add table public.waitlist;
alter publication supabase_realtime add table public.audit_logs;
alter publication supabase_realtime add table public.sectors;

-- ============ SEED DATA ============
do $$
declare
  s_uti1 uuid := gen_random_uuid();
  s_uti2 uuid := gen_random_uuid();
  s_cm   uuid := gen_random_uuid();
  s_cc   uuid := gen_random_uuid();
  i int;
begin
  insert into public.sectors (id, name, type, chief) values
    (s_uti1, 'UTI 1', 'critical',  'Coord. Mariana Lopes'),
    (s_uti2, 'UTI 2', 'critical',  'Coord. Rafael Mendes'),
    (s_cm,   'Clínica Médica',    'infirmary', 'Coord. Júlia Faria'),
    (s_cc,   'Clínica Cirúrgica', 'infirmary', 'Coord. Bruno Tavares');

  -- UTI 1: 12 leitos
  for i in 1..12 loop
    insert into public.beds (label, sector_id, status) values ('Leito 1'||lpad(i::text,2,'0'), s_uti1, 'vacant');
  end loop;
  update public.beds set status='occupied', patient_name='Carlos Almeida', patient_age=67, patient_diagnosis='Sepse pulmonar', admission_date=now()-interval '4 days' where sector_id=s_uti1 and label='Leito 101';
  update public.beds set status='occupied', patient_name='Heloísa Ramos', patient_age=54, patient_diagnosis='Pós-operatório cardíaco', admission_date=now()-interval '2 days' where sector_id=s_uti1 and label='Leito 102';
  update public.beds set status='isolation', patient_name='João Pedro Lima', patient_age=71, patient_diagnosis='Influenza A grave', admission_date=now()-interval '6 days' where sector_id=s_uti1 and label='Leito 103';
  update public.beds set status='occupied', patient_name='Marta Souza', patient_age=60, patient_diagnosis='IAM', admission_date=now()-interval '1 days' where sector_id=s_uti1 and label='Leito 104';
  update public.beds set status='cleaning' where sector_id=s_uti1 and label='Leito 105';
  update public.beds set status='occupied', patient_name='Antônio Reis', patient_age=78, patient_diagnosis='AVC isquêmico', admission_date=now()-interval '8 days' where sector_id=s_uti1 and label='Leito 106';
  update public.beds set status='occupied', patient_name='Lúcia Pereira', patient_age=45, patient_diagnosis='Choque séptico', admission_date=now()-interval '3 days' where sector_id=s_uti1 and label='Leito 107';
  update public.beds set status='occupied', patient_name='Renato Vieira', patient_age=39, patient_diagnosis='Politrauma', admission_date=now()-interval '5 days' where sector_id=s_uti1 and label='Leito 109';

  -- UTI 2: 10 leitos
  for i in 1..10 loop
    insert into public.beds (label, sector_id, status) values ('Leito 2'||lpad(i::text,2,'0'), s_uti2, 'vacant');
  end loop;
  update public.beds set status='occupied', patient_name='Sandra Oliveira', patient_age=58, patient_diagnosis='Insuf. respiratória', admission_date=now()-interval '2 days' where sector_id=s_uti2 and label='Leito 201';
  update public.beds set status='occupied', patient_name='Pedro Henrique', patient_age=33, patient_diagnosis='Pancreatite aguda', admission_date=now()-interval '7 days' where sector_id=s_uti2 and label='Leito 203';
  update public.beds set status='cleaning' where sector_id=s_uti2 and label='Leito 204';
  update public.beds set status='isolation', patient_name='Beatriz Cunha', patient_age=29, patient_diagnosis='Tuberculose', admission_date=now()-interval '10 days' where sector_id=s_uti2 and label='Leito 205';
  update public.beds set status='occupied', patient_name='Edson Moraes', patient_age=64, patient_diagnosis='Edema agudo de pulmão', admission_date=now()-interval '1 days' where sector_id=s_uti2 and label='Leito 206';

  -- CM: 20
  for i in 1..20 loop
    insert into public.beds (label, sector_id, status) values ('Leito CM'||lpad(i::text,2,'0'), s_cm, 'vacant');
  end loop;
  update public.beds set status='occupied', patient_name='Vera Lúcia', patient_age=70, patient_diagnosis='ICC descompensada', admission_date=now()-interval '3 days' where sector_id=s_cm and label='Leito CM01';
  update public.beds set status='occupied', patient_name='Marcos Dias', patient_age=52, patient_diagnosis='DPOC exacerbada', admission_date=now()-interval '5 days' where sector_id=s_cm and label='Leito CM02';
  update public.beds set status='occupied', patient_name='Cláudia Nunes', patient_age=41, patient_diagnosis='Pneumonia', admission_date=now()-interval '2 days' where sector_id=s_cm and label='Leito CM04';
  update public.beds set status='cleaning' where sector_id=s_cm and label='Leito CM05';
  update public.beds set status='occupied', patient_name='Hugo Bastos', patient_age=66, patient_diagnosis='Diabetes descompensada', admission_date=now()-interval '4 days' where sector_id=s_cm and label='Leito CM07';
  update public.beds set status='occupied', patient_name='Tereza Gomes', patient_age=73, patient_diagnosis='ITU complicada', admission_date=now()-interval '2 days' where sector_id=s_cm and label='Leito CM08';

  -- CC: 15
  for i in 1..15 loop
    insert into public.beds (label, sector_id, status) values ('Leito CR'||lpad(i::text,2,'0'), s_cc, 'vacant');
  end loop;
  update public.beds set status='occupied', patient_name='Felipe Andrade', patient_age=47, patient_diagnosis='Pós-op. colecistectomia', admission_date=now()-interval '1 days' where sector_id=s_cc and label='Leito CR01';
  update public.beds set status='occupied', patient_name='Adriana Castro', patient_age=55, patient_diagnosis='Pós-op. herniorrafia', admission_date=now()-interval '2 days' where sector_id=s_cc and label='Leito CR03';
  update public.beds set status='cleaning' where sector_id=s_cc and label='Leito CR05';
  update public.beds set status='occupied', patient_name='Roberto Silva', patient_age=62, patient_diagnosis='Pós-op. prostatectomia', admission_date=now()-interval '3 days' where sector_id=s_cc and label='Leito CR06';

  -- Waitlist
  insert into public.waitlist (patient_name, patient_age, patient_diagnosis, priority, requested_sector_id, origin, note, waiting_since) values
    ('Maria Aparecida', 68, 'Sepse de foco urinário', 'emergency', s_uti1, 'UPA Central', 'Hipotensa, lactato elevado, em DVA', now()-interval '135 min'),
    ('Diego Fernandes', 24, 'Politrauma por acidente moto', 'very_urgent', s_uti2, 'Pronto Socorro', 'Estável, aguardando vaga em UTI para monitorização', now()-interval '80 min'),
    ('Eliane Tavares', 49, 'Pneumonia comunitária', 'urgent', s_cm, 'Ambulatório', 'Necessita oxigenoterapia, antibiótico EV', now()-interval '220 min'),
    ('Otávio Pinto', 36, 'Cólica renal complicada', 'standard', s_cc, 'Consulta eletiva', 'Programado para procedimento cirúrgico', now()-interval '400 min'),
    ('Patrícia Mello', 58, 'AVE em investigação', 'emergency', s_uti1, 'SAMU', 'Déficit motor à direita, NIHSS 14', now()-interval '45 min'),
    ('Ricardo Alves', 71, 'Descompensação cardíaca', 'very_urgent', s_cm, 'UPA Norte', 'Dispneia em repouso, ECG alterado', now()-interval '170 min');

  -- Audit logs
  insert into public.audit_logs (timestamp, action, patient, detail) values
    (now()-interval '30 min',  'Alta hospitalar', 'Joana Ribeiro',  'Leito CM05 — Clínica Médica'),
    (now()-interval '90 min',  'Admissão',        'Carlos Almeida', 'Leito 101 — UTI 1'),
    (now()-interval '160 min', 'Transferência',   'Mauro Santos',   'UTI 2 → Clínica Médica'),
    (now()-interval '240 min', 'Isolamento',      'Beatriz Cunha',  'Leito 205 — UTI 2'),
    (now()-interval '310 min', 'Alta hospitalar', 'Sérgio Lopes',   'Leito CR03 — Clínica Cirúrgica'),
    (now()-interval '420 min', 'Limpeza concluída','—',             'Leito 108 — UTI 1'),
    (now()-interval '560 min', 'Admissão',        'Renato Vieira',  'Leito 109 — UTI 1'),
    (now()-interval '700 min', 'Alta hospitalar', 'Helena Castro',  'Leito CM12 — Clínica Médica');
end $$;
