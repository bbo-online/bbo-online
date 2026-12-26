create table admins(user_id uuid primary key references auth.users on delete cascade);
alter table admins enable row level security;
create function is_admin() returns boolean language sql security definer set search_path=public
as $$ select exists(select 1 from admins where user_id=auth.uid()) $$;
create table categories(id bigint generated always as identity primary key, name text not null, slug text unique not null, sort int default 0);
create table channels(id bigint generated always as identity primary key, name text not null, country text, category text, url text not null, logo text, enabled boolean default true);
create table headlines(id bigint generated always as identity primary key, text text not null, sort int default 0);
create table settings(id int primary key check(id=1), data jsonb not null default '{}');
do $$ declare t text; begin
 foreach t in array array['categories','channels','headlines','settings'] loop
  execute format('alter table %I enable row level security',t);
  execute format('create policy w on %I for all to authenticated using(is_admin()) with check(is_admin())',t);
  execute format('create policy r on %I for select using(%s)',t,case t when 'channels' then 'enabled' else 'true' end);
  execute format('grant select on %I to anon,authenticated',t);
  execute format('grant insert,update,delete on %I to authenticated',t);
 end loop; end $$;
insert into settings values(1,'{"siteName":"BBO ONLINE","tagline":"সবার জন্য, সবসময়","ticker":true,"speed":60,"azan":true,"volume":0.8,"method":"Karachi","madhab":"Hanafi"}');
insert into categories(name,slug,sort) values('Bangladesh','bangladesh',1),('News','news',2),('Sports','sports',3),('Movies','movies',4),('Entertainment','entertainment',5),('Islamic','islamic',6),('Music','music',7),('Kids','kids',8),('International','international',9),('Series','series',10),('Live Events','events',11);
insert into headlines(text) values('BBO ONLINE এ আপনাকে স্বাগতম');
insert into storage.buckets(id,name,public) values('media','media',true);
create policy media_admin on storage.objects for all to authenticated using(bucket_id='media' and is_admin()) with check(bucket_id='media' and is_admin());
