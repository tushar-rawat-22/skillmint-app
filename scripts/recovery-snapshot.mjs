import assert from "node:assert/strict";
import crypto from "node:crypto";

// Matches the reviewed CLI 2.109.1 data dump, not its schema-only exclusions.
export const DATA_EXCLUDED_SCHEMAS = "information_schema|pg_*|graphql|graphql_public|pgsodium|pgsodium_masks|pgtle|repack|tiger|tiger_data|timescaledb_*|_timescaledb_*|topology|vault|etl|extensions|pgbouncer|realtime|supabase_migrations|_analytics|_realtime|_supavisor";
const excludedSchemas = new RegExp(`^(?:${DATA_EXCLUDED_SCHEMAS.replaceAll("*", ".*")})$`);
const excludedTables = new Set(["auth.schema_migrations", "storage.migrations", "supabase_functions.migrations", "storage.buckets_vectors", "storage.vector_indexes"]);
export const identifier = (value) => `"${value.replaceAll('"', '""')}"`;
export const qualified = (row) => `${identifier(row.schema)}.${identifier(row.name)}`;
export const digest = (value) => crypto.createHash("sha256").update(JSON.stringify(value)).digest("hex");

export function canonicalBuildIdConstraint(definition) {
  // PostgreSQL reparsing flattens this frozen V5 AND tree. Accept exactly the
  // two observed renderings, never arbitrary parenthesis/string stripping.
  const nested = "CHECK ((((char_length(build_id) >= 1) AND (char_length(build_id) <= 64)) AND (build_id ~ '^[A-Za-z0-9._-]+$'::text)))";
  const flat = "CHECK (((char_length(build_id) >= 1) AND (char_length(build_id) <= 64) AND (build_id ~ '^[A-Za-z0-9._-]+$'::text)))";
  assert.ok(definition === nested || definition === flat, "frozen_build_id_constraint_drift");
  return nested;
}

export async function roleEvidence(client) {
  const roles = await client.query(`select rolname, rolsuper, rolinherit, rolcreaterole,
    rolcreatedb, rolcanlogin, rolreplication, rolbypassrls, rolconnlimit,
    rolvaliduntil::text, rolconfig from pg_catalog.pg_roles order by rolname`);
  const memberships = await client.query(`select r.rolname as role, m.rolname as member,
    g.rolname as grantor, a.admin_option, a.inherit_option, a.set_option
    from pg_catalog.pg_auth_members a join pg_catalog.pg_roles r on r.oid=a.roleid
    join pg_catalog.pg_roles m on m.oid=a.member
    join pg_catalog.pg_roles g on g.oid=a.grantor order by 1,2,3`);
  const settings = await client.query(`select coalesce(r.rolname,'ALL') as role,
    coalesce(d.datname,'ALL') as database, s.setconfig
    from pg_catalog.pg_db_role_setting s left join pg_catalog.pg_roles r on r.oid=s.setrole
    left join pg_catalog.pg_database d on d.oid=s.setdatabase order by 1,2`);
  return { roles: roles.rows, memberships: memberships.rows, settings: settings.rows };
}

export function assertProviderRoles(evidence) {
  const reserved = new Set(["anon", "authenticated", "authenticator", "dashboard_user", "pg_checkpoint",
    "pg_create_subscription", "pg_database_owner", "pg_execute_server_program", "pg_maintain", "pg_monitor",
    "pg_read_all_data", "pg_read_all_settings", "pg_read_all_stats", "pg_read_server_files", "pg_signal_backend",
    "pg_stat_scan_tables", "pg_use_reserved_connections", "pg_write_all_data", "pg_write_server_files", "pgbouncer",
    "postgres", "service_role", "supabase_admin", "supabase_auth_admin", "supabase_etl_admin", "supabase_functions_admin",
    "supabase_privileged_role", "supabase_read_only_user", "supabase_realtime_admin", "supabase_replication_admin", "supabase_storage_admin"]);
  assert.ok(evidence.roles.every((r) => reserved.has(r.rolname)), "snapshot_custom_roles_unsupported");
}

export async function relations(client) {
  const rows = (await client.query(`select n.nspname as schema, c.relname as name, c.relkind
    from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace
    where c.relkind in ('r','p','S','f','m') and n.nspname !~ '^pg_' and n.nspname <> 'information_schema'
    order by 1,2`)).rows;
  return rows.filter((r) => (r.schema === "supabase_migrations" || !excludedSchemas.test(r.schema))
    && !excludedTables.has(`${r.schema}.${r.name}`));
}

export async function recoveryCounts(client, tables) {
  tables ??= await relations(client);
  const counts = {};
  for (const row of tables) {
    if (row.relkind === "S") continue;
    assert.ok(["r", "p"].includes(row.relkind), "snapshot_nontransactional_relation_unsupported");
    counts[`${row.schema}.${row.name}`] = (await client.query(`select count(*)::text as count from ${qualified(row)}`)).rows[0].count;
  }
  return counts;
}

export async function sequencePlan(client, tables = undefined) {
  tables ??= await relations(client);
  const plan = [];
  for (const row of tables.filter((r) => r.relkind === "S")) {
    const result = await client.query(`select s.seqincrement::text, s.seqmin::text,
      s.seqmax::text, s.seqstart::text, s.seqcycle, tn.nspname as schema,
      t.relname as name, a.attname as column, a.atttypid::regtype::text as column_type
      from pg_catalog.pg_sequence s
      join pg_catalog.pg_depend d on d.classid='pg_class'::regclass and d.objid=s.seqrelid and d.deptype in ('a','i')
      join pg_catalog.pg_class t on t.oid=d.refobjid
      join pg_catalog.pg_namespace tn on tn.oid=t.relnamespace
      join pg_catalog.pg_attribute a on a.attrelid=t.oid and a.attnum=d.refobjsubid
      where s.seqrelid=$1::regclass`, [qualified(row)]);
    assert.equal(result.rows.length, 1, "snapshot_unowned_sequence_unsupported");
    const definition = result.rows[0];
    assert.ok(definition.seqincrement === "1" && definition.seqmin === "1"
      && definition.seqstart === "1" && !definition.seqcycle, "snapshot_sequence_allocator_unsupported");
    const columnMax = { smallint: 32767n, integer: 2147483647n, bigint: 9223372036854775807n }[definition.column_type];
    assert.ok(columnMax, "snapshot_sequence_column_type_unsupported");
    assert.ok(tables.some((t) => t.schema === definition.schema && t.name === definition.name && ["r", "p"].includes(t.relkind)),
      "snapshot_sequence_owner_not_captured");
    const max = (await client.query(`select coalesce(max(${identifier(definition.column)})::bigint,0)::text as max from ${qualified(definition)}`)).rows[0].max;
    assert.ok(BigInt(max) >= 0n && BigInt(max) < BigInt(definition.seqmax)
      && BigInt(max) < columnMax, "snapshot_sequence_exhausted_or_negative");
    plan.push({ sequence: { schema: row.schema, name: row.name }, ...definition, snapshot_max: max });
  }
  return plan;
}

export async function publicCatalog(client) {
  // Explicit catalog reads are snapshot-bound; output is confidential manifest data.
  // A schema containing only functions/types (or no objects yet) is still
  // dumped. Deriving scope from relations silently omitted its owner/ACLs.
  const schemas = (await client.query("select nspname from pg_catalog.pg_namespace order by nspname")).rows
    .map((row) => row.nspname)
    .filter((name) => name === "supabase_migrations" || !excludedSchemas.test(name));
  const result = await client.query(`select kind, name, detail from (
    select 'relation' as kind, n.nspname||'.'||c.relname as name,
      jsonb_build_array(r.rolname,c.relkind,c.relrowsecurity,c.relforcerowsecurity,c.relacl)::text as detail
    from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace
    join pg_catalog.pg_roles r on r.oid=c.relowner where n.nspname=any($1)
    union all
    select 'column', n.nspname||'.'||c.relname||'.'||a.attname,
      jsonb_build_array(pg_catalog.format_type(a.atttypid,a.atttypmod),a.attnotnull,
        pg_catalog.pg_get_expr(d.adbin,d.adrelid),a.attidentity,a.attgenerated,a.attacl)::text
    from pg_catalog.pg_attribute a join pg_catalog.pg_class c on c.oid=a.attrelid
    join pg_catalog.pg_namespace n on n.oid=c.relnamespace
    left join pg_catalog.pg_attrdef d on d.adrelid=c.oid and d.adnum=a.attnum
    where n.nspname=any($1) and a.attnum>0 and not a.attisdropped
    union all
    select 'function', n.nspname||'.'||p.proname||'('||pg_catalog.pg_get_function_identity_arguments(p.oid)||')',
      jsonb_build_array(r.rolname,p.prosrc,p.prosecdef,p.proconfig,p.proacl,
        pg_catalog.pg_get_function_result(p.oid))::text
    from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace
    join pg_catalog.pg_roles r on r.oid=p.proowner where n.nspname=any($1)
    union all
    select 'policy', n.nspname||'.'||c.relname||'.'||p.polname,
      jsonb_build_array(p.polcmd,p.polpermissive,
        (select array_agg(coalesce(r.rolname,'PUBLIC') order by coalesce(r.rolname,'PUBLIC'))
         from unnest(p.polroles) roleid left join pg_catalog.pg_roles r on r.oid=roleid),
        pg_catalog.pg_get_expr(p.polqual,p.polrelid),pg_catalog.pg_get_expr(p.polwithcheck,p.polrelid))::text
    from pg_catalog.pg_policy p join pg_catalog.pg_class c on c.oid=p.polrelid
    join pg_catalog.pg_namespace n on n.oid=c.relnamespace where n.nspname=any($1)
    union all
    select 'default_acl', r.rolname||'.'||coalesce(n.nspname,'')||'.'||d.defaclobjtype::text,
      d.defaclacl::text from pg_catalog.pg_default_acl d
    join pg_catalog.pg_roles r on r.oid=d.defaclrole
    left join pg_catalog.pg_namespace n on n.oid=d.defaclnamespace
    where n.nspname=any($1) or d.defaclnamespace=0
    union all
    select 'constraint', n.nspname||'.'||c.relname||'.'||k.conname,pg_catalog.pg_get_constraintdef(k.oid)
    from pg_catalog.pg_constraint k join pg_catalog.pg_class c on c.oid=k.conrelid
    join pg_catalog.pg_namespace n on n.oid=c.relnamespace where n.nspname=any($1)
    union all
    select 'index', schemaname||'.'||indexname,indexdef from pg_catalog.pg_indexes where schemaname=any($1)
    union all
    select 'trigger', n.nspname||'.'||c.relname||'.'||t.tgname,pg_catalog.pg_get_triggerdef(t.oid)
    from pg_catalog.pg_trigger t join pg_catalog.pg_class c on c.oid=t.tgrelid
    join pg_catalog.pg_namespace n on n.oid=c.relnamespace where n.nspname=any($1) and not t.tgisinternal
    union all
    select 'schema', n.nspname, jsonb_build_array(r.rolname,n.nspacl)::text
    from pg_catalog.pg_namespace n join pg_catalog.pg_roles r on r.oid=n.nspowner where n.nspname=any($1)
    union all
    select 'type', n.nspname||'.'||t.typname, jsonb_build_array(r.rolname,t.typtype,t.typacl)::text
    from pg_catalog.pg_type t join pg_catalog.pg_namespace n on n.oid=t.typnamespace
    join pg_catalog.pg_roles r on r.oid=t.typowner where n.nspname=any($1)
  ) evidence order by kind,name,detail`, [schemas]);
  return result.rows.map((row) => row.kind === "constraint" && row.name === "public.analytics_events.analytics_events_build_id_check"
    ? { ...row, detail: canonicalBuildIdConstraint(row.detail) } : row);
}

export function snapshotArgument(snapshot) {
  assert.match(snapshot, /^[0-9A-F]{8}-[0-9A-F]{8}-[0-9]+$/u, "snapshot_id_invalid");
  return `--snapshot=${snapshot}`;
}

// The caller owns connection TLS and all dump subprocesses. Never block the event loop
// while this transaction is alive: exporter loss must cancel an in-flight child.
export async function synchronizedCapture(client, operation, { timeoutMs = 600000 } = {}) {
  assert.ok(Number.isInteger(timeoutMs) && timeoutMs > 0 && timeoutMs <= 600000, "snapshot_timeout_invalid");
  const controller = new AbortController();
  const deadline = Date.now() + timeoutMs;
  const lost = () => controller.abort();
  client.on("error", lost);
  client.on("end", lost);
  const timer = setTimeout(lost, timeoutMs);
  try {
    // Discover names in a separate read-only transaction. The exporter must lock
    // BEFORE taking its first MVCC snapshot, otherwise a TRUNCATE could commit
    // between catalog discovery and lock acquisition and erase old-snapshot rows.
    await client.query("begin read only");
    let probed;
    try { probed = await relations(client); } finally { await client.query("rollback"); }
    await client.query("begin isolation level repeatable read read only");
    await client.query("set local lock_timeout = '2s'");
    await client.query("set local statement_timeout = '60s'");
    await client.query("set local idle_in_transaction_session_timeout = '11min'");
    assert.ok(probed.every((r) => ["r", "p", "S"].includes(r.relkind)), "snapshot_nontransactional_relation_unsupported");
    const dataTables = probed.filter((r) => r.relkind !== "S");
    if (dataTables.length) await client.query(`lock table ${dataTables.map(qualified).join(",")} in access share mode nowait`);
    const tables = await relations(client);
    assert.equal(digest(tables), digest(probed), "snapshot_relation_discovery_drift");
    assert.equal((await client.query("select exists(select 1 from pg_catalog.pg_largeobject_metadata) as present")).rows[0].present,
      false, "snapshot_large_objects_unsupported");
    const sequences = await sequencePlan(client, tables);
    const roles = await roleEvidence(client);
    assertProviderRoles(roles);
    const snapshot = (await client.query("select pg_catalog.pg_export_snapshot() as snapshot")).rows[0].snapshot;
    snapshotArgument(snapshot);
    const assertAlive = async () => {
      assert.ok(!controller.signal.aborted && Date.now() < deadline, "snapshot_exporter_lost_or_deadline");
      const current = (await client.query("select pg_catalog.pg_export_snapshot() as snapshot")).rows[0].snapshot;
      // Export identifiers may differ; the transaction and its frozen view must stay alive.
      snapshotArgument(current);
      assert.ok(!controller.signal.aborted, "snapshot_exporter_lost_or_deadline");
    };
    const value = await operation({ snapshot, signal: controller.signal, tables, sequences, roles, assertAlive });
    await assertAlive();
    return value;
  } finally {
    clearTimeout(timer);
    await client.query("rollback").catch(() => {});
    client.off("error", lost);
    client.off("end", lost);
  }
}
