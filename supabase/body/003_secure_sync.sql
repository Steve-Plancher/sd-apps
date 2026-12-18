begin;

create schema if not exists body_private;
revoke all on schema body_private from public, anon, authenticated;

-- Field specs use JSON types and add calendar dates, ISO times, string
-- enums separated by pipes, and optional or nullable fields.
create or replace function body_private.field_matches(value jsonb, expected text)
returns boolean
language plpgsql
stable
set search_path = ''
as $$
declare
  raw text;
begin
  if right(expected, 1) = '?' then
    if value is null or value = 'null'::jsonb then return true; end if;
    expected := left(expected, -1);
  elsif value is null then
    return false;
  end if;

  if expected = 'date' or expected = 'timestamp' then
    if jsonb_typeof(value) <> 'string' then return false; end if;
    raw := value #>> '{}';
    if expected = 'date' then
      return raw ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' and isfinite(raw::date);
    end if;
    return raw ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,6})?(Z|[+-][0-9]{2}:[0-9]{2})$'
      and isfinite(raw::timestamptz);
  end if;
  if position('|' in expected) > 0 then
    return jsonb_typeof(value) = 'string' and (value #>> '{}') = any(string_to_array(expected, '|'));
  end if;
  if expected = 'number' then
    if jsonb_typeof(value) <> 'number' then return false; end if;
    return abs(value::numeric) <= 1.7976931348623157e308::numeric;
  end if;
  if expected = 'integer' then
    if jsonb_typeof(value) <> 'number' then return false; end if;
    return (value::numeric) = trunc(value::numeric) and abs(value::numeric) <= 9007199254740991;
  end if;
  return jsonb_typeof(value) = expected;
exception when invalid_datetime_format or datetime_field_overflow or invalid_time_zone_displacement_value then
  return false;
end;
$$;

create or replace function body_private.fields_match(data jsonb, fields jsonb)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_typeof(data) = 'object', false) and not exists (
    select 1 from jsonb_each_text(fields) f
    where not body_private.field_matches(data -> f.key, f.value)
  );
$$;

create or replace function body_private.list_matches(data jsonb, fields jsonb)
returns boolean
language plpgsql
stable
set search_path = ''
as $$
begin
  if jsonb_typeof(data) is distinct from 'array' then return false; end if;
  return not exists (
    select 1 from jsonb_array_elements(data) e
    where not body_private.fields_match(e, fields)
  );
end;
$$;

create or replace function body_private.workout_items()
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select '{"exerciseId":"string","sets":"integer","reps":"integer"}'::jsonb;
$$;

create or replace function body_private.workout_sets()
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select '{"id":"string","exerciseId":"string","weight":"number?","unit":"lb|kg","reps":"integer","repsLeft":"integer?","at":"timestamp"}'::jsonb;
$$;

create or replace function body_private.record_matches(kind text, data jsonb)
returns boolean
language plpgsql
stable
set search_path = ''
as $$
declare
  food constant jsonb := '{"name":"string","portion":"string","calories":"number?","protein":"number?","estimated":"boolean"}';
begin
  case kind
    when 'profile' then
      return body_private.fields_match(data, '{
        "goal":"habit|strength|muscle|fat_loss","goalNote":"string","weeklyTarget":"integer","likelyDays":"array","likelyTime":"string",
        "birthday":"date","gender":"string","bodyModel":"male|female","heightCm":"number","weightUnit":"lb|kg","lengthUnit":"in|cm",
        "safetyFlag":"boolean","completedAt":"string"
      }')
        and (body_private.field_matches(data -> 'completedAt', 'timestamp') or body_private.field_matches(data -> 'completedAt', 'date'))
        and not exists (
          select 1 from jsonb_array_elements(case when jsonb_typeof(data -> 'likelyDays') = 'array' then data -> 'likelyDays' else '[]' end) e
          where not body_private.field_matches(e, 'integer') or e < '0'::jsonb or e > '6'::jsonb
        );
    when 'routine' then
      return body_private.fields_match(data, '{"name":"string","warmupMinutes":"number","active":"boolean","source":"starter|custom|ai","short":"object"}')
        and body_private.fields_match(data -> 'short', '{"warmupMinutes":"number"}')
        and body_private.list_matches(data -> 'items', body_private.workout_items())
        and body_private.list_matches(data -> 'short' -> 'items', body_private.workout_items());
    when 'workout' then
      return body_private.fields_match(data, '{
        "routineId":"string","name":"string","date":"date","kind":"full|short","startedAt":"timestamp","finishedAt":"timestamp?",
        "warmupDone":"boolean","warmupMinutes":"number","feel":"good|ok|rough?"
      }') and data ? 'finishedAt'
        and body_private.list_matches(data -> 'items', body_private.workout_items())
        and body_private.list_matches(data -> 'sets', body_private.workout_sets());
    when 'reading' then
      return body_private.fields_match(data, '{"site":"string","value":"number","unit":"string","date":"date"}')
        and data -> 'value' > '0'::jsonb
        and case when data ->> 'site' = 'weight' then data ->> 'unit' in ('lb', 'kg')
          else data ->> 'site' in ('neck', 'chest', 'waist', 'hips', 'arm', 'wrist', 'thigh', 'calf')
            and data ->> 'unit' in ('in', 'cm') end;
    when 'sleep' then
      return body_private.fields_match(data, '{"date":"date","hours":"number","quality":"integer"}')
        and data -> 'hours' between '0'::jsonb and '24'::jsonb and data -> 'quality' between '1'::jsonb and '5'::jsonb;
    when 'meal' then
      return body_private.fields_match(data, '{"name":"string","date":"date","at":"timestamp","source":"ai|manual|saved"}')
        and body_private.list_matches(data -> 'items', food);
    when 'savedMeal' then
      return body_private.fields_match(data, '{"name":"string"}') and body_private.list_matches(data -> 'items', food);
    when 'supplement' then
      return body_private.fields_match(data, '{"name":"string","amount":"string","date":"date"}');
    when 'review' then
      return body_private.fields_match(data, '{"weekStart":"date","reason":"tired|work|sick|sore|other?","note":"string","reasonDone":"boolean"}')
        and body_private.list_matches(data -> 'suggestions', '{
          "exerciseId":"string","action":"increase|hold|ease","from":"number","to":"number","unit":"lb|kg","why":"string",
          "decision":"accepted|declined?","decidedAt":"timestamp?"
        }');
    else return false;
  end case;
end;
$$;

-- Count the uncompressed JSON, record identifiers and a fixed row allowance.
create or replace function body_private.record_bytes(kind text, id text, data jsonb)
returns integer
language sql
immutable
strict
set search_path = ''
as $$
  select octet_length(kind) + octet_length(id) + octet_length(data::text) + 64;
$$;

-- Keep the RPC's names, parameters and response the same. The authenticated
-- subject and the account's sync lock scope both the writes and the quota.
create or replace function public.sync_records(p_rows jsonb)
returns setof public.records
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.current_user_id();
  row_count integer;
  stored_rows bigint;
  stored_bytes bigint;
  added_rows bigint;
  added_bytes bigint;
begin
  if me is null then raise exception 'sign in first'; end if;
  if jsonb_typeof(p_rows) is distinct from 'array' then raise exception 'Sync requires a list of records'; end if;
  row_count := jsonb_array_length(p_rows);
  if row_count > 500 then raise exception 'Sync accepts at most 500 records per call'; end if;
  if octet_length(p_rows::text) > 2000000 then raise exception 'Sync accepts at most 2 MB per call'; end if;
  if row_count = 0 then return; end if;
  if exists (
    select 1 from jsonb_array_elements(p_rows) p
    where not body_private.fields_match(p, '{"kind":"string","id":"string","data":"object","deleted":"boolean","updated_at":"timestamp"}')
      or p ->> 'kind' not in ('profile', 'routine', 'workout', 'reading', 'sleep', 'meal', 'savedMeal', 'supplement', 'review')
      or length(p ->> 'id') not between 1 and 80
      or pg_column_size(p -> 'data') >= 65536
  ) then raise exception 'Invalid sync record or record exceeds its size limit'; end if;
  if exists (
    select 1 from jsonb_to_recordset(p_rows) as p(kind text, id text)
    group by p.kind, p.id having count(*) > 1
  ) then raise exception 'Sync requires unique record IDs within each kind'; end if;

  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  select count(*), coalesce(sum(body_private.record_bytes(r.kind, r.id, r.data)), 0)
    into stored_rows, stored_bytes from public.records r where r.user_id = me;

  -- Ignore older edits as before, including payloads saved by an earlier app.
  -- A tombstone can carry the legacy payload or an empty object.
  with candidates as (
    select p.*, r.id as existing_id, r.data as existing_data
    from jsonb_to_recordset(p_rows) p(kind text, id text, data jsonb, deleted boolean, updated_at timestamptz)
    left join public.records r on r.user_id = me and (r.kind, r.id) = (p.kind, p.id)
    where r.id is null or r.updated_at < date_trunc('milliseconds', least(p.updated_at, statement_timestamp() + interval '5 minutes'))
  )
  select count(*) filter (where existing_id is null),
    coalesce(sum(body_private.record_bytes(kind, id, data) - coalesce(body_private.record_bytes(kind, id, existing_data), 0)), 0),
    count(*) filter (where not deleted and body_private.record_matches(kind, data) is not true)
  into added_rows, added_bytes, row_count
  from candidates;

  if row_count > 0 then raise exception 'Invalid fields for a sync record kind'; end if;
  -- Existing accounts over a limit can still edit within their current usage.
  if stored_rows + added_rows > greatest(stored_rows, 20000) then raise exception 'Account limit is 20,000 records'; end if;
  if stored_bytes + added_bytes > greatest(stored_bytes, 25000000) then raise exception 'Account storage limit is 25 MB'; end if;

  insert into public.records (user_id, kind, id, data, deleted, updated_at)
    select me, p.kind, p.id, p.data, p.deleted, p.updated_at
    from jsonb_to_recordset(p_rows) p(kind text, id text, data jsonb, deleted boolean, updated_at timestamptz)
    on conflict (user_id, kind, id) do update
      set data = excluded.data, deleted = excluded.deleted, updated_at = excluded.updated_at;

  return query select r.* from public.records r
    join jsonb_to_recordset(p_rows) p(kind text, id text) using (kind, id)
    where r.user_id = me;
end;
$$;
revoke insert, update on public.records from public, anon, authenticated;
revoke usage on sequence public.records_seq from public, anon, authenticated;
revoke all on function public.sync_records(jsonb) from public, anon;
grant execute on function public.sync_records(jsonb) to authenticated;

notify pgrst, 'reload schema';
commit;

-- On the host gateway, cap the raw POST body for /body/v1/rpc/sync_records
-- at 2,000,000 bytes before it reaches PostgREST, including chunked requests.
-- With Envoy, use the HTTP buffer filter with max_request_bytes: 2000000
-- on that route and disable buffering for other routes. Remove this override
-- to undo the gateway limit. The RPC caps the parsed payload independently.
-- A tested 500-row page of workouts with 20 sets each fits. At five new
-- records a day, 20,000 records covers about eleven years. Both quotas count
-- deletion markers and server records only; progress photos stay on device.

-- To undo 003, first undo 004 if installed. Restore sync_records(jsonb) from
-- 001_init.sql as CREATE OR REPLACE SECURITY INVOKER, grant authenticated
-- INSERT/UPDATE on records and USAGE on records_seq, and drop the schema's
-- record_matches, record_bytes, workout_items, workout_sets, list_matches,
-- fields_match and field_matches functions in that order. Drop the empty
-- body_private schema and reload PostgREST.
