-- SIFASOP: jalankan sekali di Supabase > SQL Editor
create type peran as enum ('ADMIN','OPERATOR','PEMERIKSA','APPROVER','VIEWER');

create table units(id bigint generated always as identity primary key, parent_id bigint references units, unit_type text not null check(unit_type in('BALAI','SATPEL','RESOR')), code text unique not null, name text not null);
create table profiles(id uuid primary key references auth.users, full_name text, role peran not null default 'VIEWER', unit_id bigint references units, active boolean not null default false);
create table locations(id bigint generated always as identity primary key, unit_id bigint references units, location_type text not null default 'STASIUN', code text unique, name text not null, region text);
create table asset_categories(id bigint generated always as identity primary key, code text unique not null, name text not null);
create table asset_types(id bigint generated always as identity primary key, category_id bigint references asset_categories, code text unique not null, name text not null);
create table assets(id bigint generated always as identity primary key, asset_code text unique not null, location_id bigint not null references locations, asset_type_id bigint not null references asset_types, brand text, model text, serial_number text, procurement_year smallint, installation_year smallint, specifications jsonb, asset_condition text, operational_status text, deleted_at timestamptz);
create table documents(id bigint generated always as identity primary key, asset_id bigint not null references assets, kind text not null default 'DOKUMEN', original_name text not null, storage_path text not null, sha256 char(64), uploaded_at timestamptz default now());
create table test_certificates(id bigint generated always as identity primary key, cert_type text not null check(cert_type in('PERTAMA','BERKALA')), cert_number text not null, number_key text unique not null, owner_name text, issued_year smallint, issued_on date, tested_on date,
 expires_on date generated always as (case when cert_type='BERKALA' then (issued_on + interval '4 years')::date end) stored,
 result text, replaces_id bigint references test_certificates, renewal_required boolean not null default false, verification_note text, created_by uuid default auth.uid());
create table certificate_assets(certificate_id bigint references test_certificates, asset_id bigint references assets, primary key(certificate_id,asset_id));
create table asset_changes(id bigint generated always as identity primary key, asset_id bigint not null references assets, location_id bigint references locations, destination_location_id bigint references locations, change_type text not null check(change_type in('PENAMBAHAN','PENGURANGAN','PENGGANTIAN','MODIFIKASI','PEMINDAHAN')), changed_on date not null, data_before jsonb, data_after jsonb, created_by uuid not null default auth.uid());
create table change_evaluations(id bigint generated always as identity primary key, change_id bigint not null references asset_changes, evaluated_by uuid not null default auth.uid(), findings text not null, needs_new_first_test boolean not null default false, status text not null default 'DIAJUKAN' check(status in('DIAJUKAN','DISETUJUI','DITOLAK')), decided_by uuid);
create table certificate_obligations(id bigint generated always as identity primary key, evaluation_id bigint references change_evaluations, asset_id bigint references assets, due_on date, fulfilled_by_certificate_id bigint references test_certificates);
create table certificate_blocks(id bigint generated always as identity primary key, change_id bigint not null references asset_changes, location_id bigint not null references locations, blocked_at timestamptz not null default now(), released_at timestamptz, released_by uuid, evaluation_id bigint references change_evaluations);
create table periodic_tests(id bigint generated always as identity primary key, asset_id bigint not null references assets, planned_on date, status text not null default 'DIAJUKAN', certificate_id bigint references test_certificates);
create table import_batches(id bigint generated always as identity primary key, file_name text, sha256 char(64), status text, column_mapping jsonb, created_by uuid default auth.uid(), created_at timestamptz default now());
create table import_rows(id bigint generated always as identity primary key, batch_id bigint references import_batches, status text check(status in('VALID','PERINGATAN','DUPLIKAT','KONFLIK','GAGAL')), raw_data jsonb, messages jsonb);
create table audit_logs(id bigint generated always as identity primary key, user_id uuid, action text, entity text, old_values jsonb, new_values jsonb, at timestamptz default now());
create table settings(setting_key text primary key, setting_value text not null);

create function my_role() returns peran language sql stable security definer set search_path=public as
$$ select role from profiles where id=auth.uid() and active $$;
create function sees_location(loc bigint) returns boolean language sql stable security definer set search_path=public as
$$ with recursive t as (select u.id,u.unit_type from units u join profiles p on p.unit_id=u.id where p.id=auth.uid() and p.active
   union all select u.id,u.unit_type from units u join t on u.parent_id=t.id)
 select exists(select 1 from t where unit_type='BALAI') or exists(select 1 from locations l join t on l.unit_id=t.id where l.id=loc) $$;
create function sees_asset(a bigint) returns boolean language sql stable security definer set search_path=public as
$$ select sees_location(location_id) from assets where id=a $$;

create function block_on_change() returns trigger language plpgsql security definer set search_path=public as $$
begin
 insert into certificate_blocks(change_id,location_id) select new.id,x from (values(new.location_id),(new.destination_location_id)) v(x) where x is not null group by x;
 return new;
end $$;
create function set_change_location() returns trigger language plpgsql set search_path=public as $$
begin select location_id into new.location_id from assets where id=new.asset_id; return new; end $$;
create trigger t_loc before insert on asset_changes for each row execute function set_change_location();
create trigger t_block after insert on asset_changes for each row execute function block_on_change();

create function check_block() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.status<>'DIBATALKAN' and exists(select 1 from certificate_blocks b join assets a on a.location_id=b.location_id where a.id=new.asset_id and b.released_at is null)
 then raise exception 'Lokasi aset sedang diblokir'; end if;
 return new;
end $$;
create trigger t_check before insert or update on periodic_tests for each row execute function check_block();

create function decide_evaluation(eval_id bigint, approve boolean) returns void language plpgsql security definer set search_path=public as $$
declare e change_evaluations; a bigint;
begin
 select * into e from change_evaluations where id=eval_id and status='DIAJUKAN' for update;
 select asset_id into a from asset_changes where id=e.change_id;
 if my_role() is distinct from 'APPROVER' or e.id is null or e.evaluated_by=auth.uid() or not sees_asset(a) then raise exception 'Tidak diizinkan'; end if;
 update change_evaluations set status=case when approve then 'DISETUJUI' else 'DITOLAK' end, decided_by=auth.uid() where id=eval_id;
 if approve and e.needs_new_first_test then
  insert into certificate_obligations(evaluation_id,asset_id) values(e.id,a);
  update test_certificates set renewal_required=true where id in(select certificate_id from certificate_assets where asset_id=a);
 end if;
end $$;
create function release_block(block_id bigint) returns void language plpgsql security definer set search_path=public as $$
declare b certificate_blocks; e bigint;
begin
 select * into b from certificate_blocks where id=block_id and released_at is null for update;
 select id into e from change_evaluations where change_id=b.change_id and status='DISETUJUI' and evaluated_by<>auth.uid() limit 1;
 if my_role() is distinct from 'APPROVER' or e is null or not sees_location(b.location_id) then raise exception 'Belum ada evaluasi disetujui atau tidak diizinkan'; end if;
 update certificate_blocks set released_at=now(), released_by=auth.uid(), evaluation_id=e where id=block_id;
end $$;

create function audit() returns trigger language plpgsql security definer set search_path=public as $$
begin
 insert into audit_logs(user_id,action,entity,old_values,new_values) values(auth.uid(),tg_op,tg_table_name,to_jsonb(old),to_jsonb(new));
 return coalesce(new,old);
end $$;
create function no_delete() returns trigger language plpgsql as $$ begin raise exception 'Riwayat tidak dapat dihapus'; end $$;
create function new_user() returns trigger language plpgsql security definer set search_path=public as
$$ begin insert into profiles(id,full_name) values(new.id,new.email); return new; end $$;
create trigger t_user after insert on auth.users for each row execute function new_user();

do $$ declare t text; begin
 foreach t in array array['units','profiles','locations','asset_categories','asset_types','assets','documents','test_certificates','certificate_assets','asset_changes','change_evaluations','certificate_obligations','certificate_blocks','periodic_tests','import_batches','import_rows','audit_logs','settings'] loop
  execute format('alter table %I enable row level security',t);
  if t<>'audit_logs' then execute format('create trigger t_audit after insert or update or delete on %I for each row execute function audit()',t); end if;
 end loop;
 foreach t in array array['assets','asset_changes','change_evaluations','certificate_blocks','audit_logs'] loop
  execute format('create trigger t_nodel before delete on %I for each row execute function no_delete()',t);
 end loop;
 foreach t in array array['units','locations','asset_categories','asset_types','settings'] loop
  execute format('create policy admin_all on %I for all using(my_role()=''ADMIN'') with check(my_role()=''ADMIN'')',t);
 end loop;
 foreach t in array array['units','asset_categories','asset_types','settings'] loop
  execute format('create policy baca on %I for select using(my_role() is not null)',t);
 end loop;
 foreach t in array array['import_batches','import_rows'] loop
  execute format('create policy kelola on %I for all using(my_role() in(''ADMIN'',''OPERATOR'')) with check(my_role() in(''ADMIN'',''OPERATOR''))',t);
 end loop;
end $$;

create policy diri on profiles for select using(id=auth.uid() or my_role()='ADMIN');
create policy admin_ubah on profiles for update using(my_role()='ADMIN');
create policy baca on locations for select using(sees_location(id));
create policy baca on assets for select using(sees_location(location_id));
create policy tambah on assets for insert with check(my_role() in('ADMIN','OPERATOR') and sees_location(location_id));
create policy ubah on assets for update using(my_role() in('ADMIN','OPERATOR') and sees_location(location_id)) with check(sees_location(location_id));
create policy baca on documents for select using(sees_asset(asset_id));
create policy tambah on documents for insert with check(my_role() in('ADMIN','OPERATOR') and sees_asset(asset_id));
create policy baca on test_certificates for select using(my_role() is not null and (created_by=auth.uid() or sees_location(null) or exists(select 1 from certificate_assets c where c.certificate_id=id and sees_asset(c.asset_id))));
create policy tambah on test_certificates for insert with check(my_role() in('ADMIN','OPERATOR'));
create policy ubah on test_certificates for update using(my_role() in('ADMIN','OPERATOR') and (created_by=auth.uid() or sees_location(null)));
create policy baca on certificate_assets for select using(sees_asset(asset_id));
create policy tambah on certificate_assets for insert with check(my_role() in('ADMIN','OPERATOR') and sees_asset(asset_id));
create policy baca on periodic_tests for select using(sees_asset(asset_id));
create policy kelola on periodic_tests for insert with check(my_role() in('ADMIN','OPERATOR') and sees_asset(asset_id));
create policy ubah on periodic_tests for update using(my_role() in('ADMIN','OPERATOR') and sees_asset(asset_id));
create policy baca on asset_changes for select using(sees_asset(asset_id));
create policy catat on asset_changes for insert with check(my_role() in('ADMIN','OPERATOR') and created_by=auth.uid() and sees_asset(asset_id) and (destination_location_id is null or sees_location(destination_location_id)));
create policy baca on change_evaluations for select using(exists(select 1 from asset_changes c where c.id=change_id));
create policy evaluasi on change_evaluations for insert with check(my_role()='PEMERIKSA' and evaluated_by=auth.uid() and status='DIAJUKAN' and decided_by is null and exists(select 1 from asset_changes c where c.id=change_id));
create policy baca on certificate_obligations for select using(sees_asset(asset_id));
create policy baca on certificate_blocks for select using(sees_location(location_id));
create policy baca on audit_logs for select using(my_role() in('ADMIN','APPROVER'));

create view v_certificates with (security_invoker=true) as
select c.*, case
 when renewal_required then 'WAJIB DIPERBARUI'
 when issued_on is null then 'PERLU VERIFIKASI'
 when expires_on < (now() at time zone 'Asia/Jakarta')::date then 'KEDALUWARSA'
 when expires_on <= (now() at time zone 'Asia/Jakarta')::date + coalesce((select setting_value::int from settings where setting_key='batas_peringatan_hari'),180) then 'SEGERA BERAKHIR'
 else 'AKTIF' end as status
from test_certificates c;

insert into settings values('batas_peringatan_hari','180');
insert into units(unit_type,code,name) values('BALAI','BTP-PLM','BTP Kelas II Palembang');
insert into asset_categories(code,name) values('TEL','Telekomunikasi'),('SIN','Persinyalan'),('LAIN','Belum dikategorikan');
insert into asset_types(category_id,code,name) select c.id,v.code,v.name from (values('TEL','TELKOM','Telekomunikasi'),('SIN','SINYAL','Persinyalan'),('TEL','MOBIS','Mobis'),('TEL','TOWER','Tower Base'),('LAIN','JPL','JPL')) v(cat,code,name) join asset_categories c on c.code=v.cat;
