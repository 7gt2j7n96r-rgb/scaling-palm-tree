-- PageKit for Supabase. No private data or login secrets are in this migration.
create schema pagekit;
revoke all on schema pagekit from public, anon, authenticated;
create table pagekit.documents (
  id text primary key check(id in ('draft','site','table','settings')),
  value jsonb not null,
  rev bigint not null default 1,
  updated bigint not null default (extract(epoch from clock_timestamp())*1000)::bigint
);
create table pagekit.owner (
  id boolean primary key default true check (id),
  digest bytea not null check(octet_length(digest)=32)
);
create table pagekit.sessions (
  digest bytea primary key,
  expires timestamptz not null
);
create table pagekit.messages (
  id bigint generated always as identity primary key,
  name text not null, contact text not null, body text not null,
  created bigint not null, bucket text not null
);
create index pagekit_frequency on pagekit.messages (bucket,created);
alter table pagekit.owner enable row level security;
alter table pagekit.documents enable row level security;
alter table pagekit.sessions enable row level security;
alter table pagekit.messages enable row level security;
revoke all on all tables in schema pagekit from public,anon,authenticated;
revoke all on all sequences in schema pagekit from public,anon,authenticated;

-- Build the public tree from the locked draft. Remove hidden subtrees and unbound table data.
create function pagekit.visible_blocks(nodes jsonb, depth integer default 0)
returns jsonb language plpgsql immutable set search_path = '' as $f$
declare b jsonb; output jsonb='[]'::jsonb;
begin
  if depth>5 or jsonb_typeof(nodes) is distinct from 'array' then raise exception 'invalid tree'; end if;
  for b in select value from jsonb_array_elements(nodes) loop
    if coalesce(b->>'hidden','false') in ('true','1') then continue; end if;
    if b ? 'children' then
      b=jsonb_set(b,'{children}',pagekit.visible_blocks(b->'children',depth+1));
    end if;
    if b->>'type'='table' then
      if b#>>'{source,mode}' <> 'local' then b=jsonb_set(b,'{data}','{"cols":[],"rows":[]}'::jsonb); end if;
      if b#>>'{source,mode}' <> 'remote' then b=jsonb_set(b,'{source}',jsonb_build_object('mode',b#>>'{source,mode}')); end if;
    end if;
    output=output||jsonb_build_array(b);
  end loop;
  return output;
end
$f$;

create function pagekit.handle(op text, payload jsonb, ticket text)
returns jsonb language plpgsql security definer set search_path = '' as $f$
declare
  doc pagekit.documents%rowtype;
  tab pagekit.documents%rowtype;
  config pagekit.documents%rowtype;
  ms bigint=(extract(epoch from clock_timestamp())*1000)::bigint;
  valid boolean=false;
  token text;
  secret_hash bytea;
  answer jsonb;
  val jsonb;
  entry jsonb;
  pages jsonb='[]'::jsonb;
  ip text;
  headers jsonb;
  limiter text;
  target text;
  conflict constant jsonb = '{"error":"云端内容已更改，请先导出未保存内容，再刷新后台。","code":409}';
begin
  if octet_length(coalesce(ticket,''))>160 then return '{"error":"登录已失效。","code":401}'::jsonb; end if;
  if op='login' then
    if coalesce(length(payload->>'key'),0)<>43 or not exists(
      select 1 from pagekit.owner where digest=sha256(convert_to(payload->>'key','UTF8'))
    ) then return '{"error":"管理密钥不正确，请核对后再试。","code":401}'::jsonb; end if;
    delete from pagekit.sessions where expires <= now();
    token=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
    insert into pagekit.sessions values(sha256(convert_to(token,'UTF8')),now()+interval '12 hours');
    return jsonb_build_object('ticket',token);
  end if;
  if op is null or op not in ('site','revision','data','send') then
    secret_hash=sha256(convert_to(coalesce(ticket,''),'UTF8'));
    select exists(select 1 from pagekit.sessions where digest=secret_hash and expires>now()) into valid;
    if not valid then return '{"error":"请登录网站后台。","code":401}'::jsonb; end if;
  end if;
  if op='logout' then
    delete from pagekit.sessions where digest=secret_hash;
    return '{"ok":true}'::jsonb;
  elsif op='revision' then
    select concat(s.rev,'.',cfg.rev) into token from pagekit.documents s cross join pagekit.documents cfg
      where s.id='site' and cfg.id='settings';
    return jsonb_build_object('version',token);
  elsif op in ('site','data') then
    select * into strict doc from pagekit.documents where id='site';
    answer=jsonb_build_object('value',doc.value->'table','rev',doc.rev,'updated',doc.updated);
    if op='data' then return answer; end if;
    select * into strict config from pagekit.documents where id='settings';
    return jsonb_build_object('value',(doc.value->'page')||jsonb_build_object('acceptMessages',config.value->'accept'),
      'rev',doc.rev,'updated',doc.updated,'version',concat(doc.rev,'.',config.rev),'data',answer);
  elsif op in ('draft','settings','table') then
    select * into strict doc from pagekit.documents where id=op;
    return jsonb_build_object('value',doc.value,'rev',doc.rev,'updated',doc.updated);
  elsif op in ('save_draft','save_table','save_settings') then
    target=substr(op,6);
    val=payload->'value';
    if jsonb_typeof(val) is distinct from 'object' then return '{"error":"数据格式不正确。"}'::jsonb; end if;
    if target='draft' then
      if octet_length(val::text)>12582912 or val->>'version' is distinct from '1' or
        jsonb_typeof(val->'pages') is distinct from 'array' or jsonb_array_length(val->'pages') not between 1 and 80
      then return '{"error":"请检查模板格式，并将草稿控制在 12 MB 以内。"}'::jsonb; end if;
    elsif target='table' then
      if octet_length(val::text)>2000000 or jsonb_typeof(val->'cols') is distinct from 'array' or
        jsonb_typeof(val->'rows') is distinct from 'array' or jsonb_array_length(val->'cols') not between 1 and 40
        or jsonb_array_length(val->'rows')>1000 then return '{"error":"数据表限 40 列、1000 行和 2 MB。"}'::jsonb; end if;
      val=jsonb_build_object('cols',val->'cols','rows',val->'rows');
    else
      if jsonb_typeof(val->'accept') is distinct from 'boolean' or coalesce(length(trim(val->>'reply')),0) not between 1 and 140
        or coalesce(val->>'limit','') !~ '^[0-9]{1,3}$' or (val->>'limit')::int not between 1 and 120
        then return '{"error":"请检查提交频率和回复内容。"}'::jsonb; end if;
      val=jsonb_build_object('accept',val->'accept','reply',trim(val->>'reply'),'limit',(val->>'limit')::int);
    end if;
    update pagekit.documents set value=val,rev=rev+1,updated=ms
      where id=target and rev::text=payload->>'rev' returning * into doc;
    if not found then return conflict; end if;
    return jsonb_build_object('rev',doc.rev,'updated',doc.updated);
  elsif op='publish' then
    select * into strict doc from pagekit.documents where id='draft' for update;
    select * into strict tab from pagekit.documents where id='table' for update;
    if doc.rev::text is distinct from (payload->>'rev') or tab.rev::text is distinct from (payload->>'tableRev')
      then return conflict; end if;
    for entry in select value from jsonb_array_elements(doc.value->'pages') loop
      pages=pages||jsonb_build_array(jsonb_build_object('id',entry->'id','name',entry->'name',
        'blocks',pagekit.visible_blocks(entry->'blocks')));
    end loop;
    val=jsonb_build_object('version',1,'pages',pages,'theme',doc.value->'theme','home',doc.value->'home',
      'title',doc.value->'title','assets','[]'::jsonb);
    answer=jsonb_build_object('page',val,
      'form',jsonb_path_exists(pages,'lax $.** ? (@.type == "form")'),
      'table',case when jsonb_path_exists(pages,'lax $.** ? (@.type == "table" && @.source.mode == "database")')
         then tab.value else '{"cols":[],"rows":[]}'::jsonb end);
    update pagekit.documents set value=answer,rev=rev+1,updated=ms where id='site' returning * into doc;
    return jsonb_build_object('rev',doc.rev,'updated',doc.updated);
  elsif op='send' then
    if octet_length(payload::text)>16000 or coalesce(length(trim(payload->>'name')),0) not between 1 and 80
      or coalesce(length(trim(payload->>'contact')),0) not between 1 and 160
      or coalesce(length(trim(payload->>'body')),0) not between 1 and 2000
      then return '{"error":"请检查姓名、联系方式和留言内容。"}'::jsonb; end if;
    select * into strict config from pagekit.documents where id='settings';
    if config.value->>'accept' is distinct from 'true' or
      not exists(select 1 from pagekit.documents where id='site' and value->>'form'='true')
      then return '{"error":"目前暂停接收留言。"}'::jsonb; end if;
    headers=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
    ip=coalesce(headers->>'cf-connecting-ip',nullif(split_part(headers->>'x-forwarded-for',',',1),''),'shared');
    select encode(sha256(digest||convert_to(current_date::text||'|'||ip,'UTF8')),'hex') into limiter from pagekit.owner;
    perform pg_advisory_xact_lock(hashtextextended(limiter,0));
    if (select count(*) from pagekit.messages where bucket=limiter and created>ms-60000)>=(config.value->>'limit')::int
      then return '{"error":"发送过于频繁，请稍后再试。"}'::jsonb; end if;
    insert into pagekit.messages(name,contact,body,created,bucket) values(trim(payload->>'name'),trim(payload->>'contact'),trim(payload->>'body'),ms,limiter);
    return jsonb_build_object('ok',true,'message',config.value->>'reply');
  elsif op='messages' then
    select coalesce(jsonb_agg(m order by m.id desc),'[]'::jsonb) into answer from
      (select id,name,contact,body,created from pagekit.messages order by id desc limit 500) m;
    return answer;
  end if;
  return '{"error":"未知请求。"}'::jsonb;
end
$f$;

-- Expose only the dispatch function through PostgREST. No browser has direct table grants.
create function public.pagekit_rpc(op text, payload jsonb default '{}'::jsonb, ticket text default '')
returns jsonb language sql security invoker set search_path = ''
as $f$ select pagekit.handle(op,payload,ticket) $f$;
revoke execute on all functions in schema pagekit from public,anon,authenticated;
revoke execute on function public.pagekit_rpc(text,jsonb,text) from public,anon,authenticated;
grant usage on schema pagekit to anon,authenticated;
grant execute on function pagekit.handle(text,jsonb,text) to anon,authenticated;
grant execute on function public.pagekit_rpc(text,jsonb,text) to anon,authenticated;
notify pgrst, 'reload schema';
