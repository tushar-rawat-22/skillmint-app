import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { spawnSync } from "node:child_process";
import pg from "pg";

const { Client } = pg;

const EXPECTED_PROJECT_REF = "iylxqtpnhgckdbomfvtz";
const EXPECTED_CLI_VERSION = "2.109.1";
const SESSION_POOLER_HOST = /^(?:aws|gcp|azure)-[0-9]+-[a-z0-9-]+\.pooler\.supabase\.com$/;
const RESTORE_CONFIRMATION = "YES_RESTORE_SKILLMINT_BACKUP_TO_ISOLATED_LOCAL_DB";
const LOCAL_DATABASE = Object.freeze({
  host: "127.0.0.1",
  port: 54322,
  database: "postgres",
  user: "postgres",
  password: "postgres",
});
const EXPECTED_MIGRATIONS = Object.freeze([
  "20260723000100",
  "20260723000200",
  "20260723000300",
  "20260723000400",
  "20260723000500",
  "20260723000600",
  "20260723000700",
  "20260727000750",
  "20260727000800",
  "20260730000900",
  "20260823001000",
  "20260823001100",
  "20260829001200",
  "20260911001300",
  "20260911001350",
  "20260912001400",
]);
const EXPECTED_PUBLIC_TABLES = Object.freeze([
  "access_requests",
  "account_personas",
  "active_resume_selections",
  "analytics_events",
  "beta_feedback",
  "candidate_evidence_reviews",
  "candidate_job_lifecycle",
  "career_snapshots",
  "job_matches",
  "oauth_deletion_reauth_intents",
  "profiles",
  "proof_briefs",
  "recruiter_role_evidence_maps",
  "resume_analyses",
]);
const BACKUP_FILES = Object.freeze([
  "roles.sql",
  "schema.sql",
  "data.sql",
  "history_schema.sql",
  "history_data.sql",
]);

function fail(message) {
  throw new Error(message);
}

function redact(text, values = []) {
  let output = String(text ?? "");
  for (const value of values) {
    if (typeof value === "string" && value.length > 0) {
      output = output.split(value).join("[REDACTED]");
    }
  }
  return output;
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: options.cwd ?? process.cwd(),
    encoding: "utf8",
    env: options.env ?? process.env,
    input: options.input,
    stdio: options.stdio ?? [options.input === undefined ? "ignore" : "pipe", "pipe", "pipe"],
    timeout: options.timeout ?? 180000,
  });
  const redactions = options.redact ?? [];
  if (result.error) fail(`${command}_unavailable:${redact(result.error.message, redactions)}`);
  if (result.status !== 0) {
    if (options.errorLabel) fail(`${command}_failed:${options.errorLabel}`);
    const detail = redact(result.stderr || result.stdout || "command failed", redactions).trim();
    fail(`${command}_failed:${detail.slice(0, 1200)}`);
  }
  return result;
}

function repoRoot() {
  return path.resolve(process.cwd());
}

function isInside(parent, candidate) {
  const relative = path.relative(parent, candidate);
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

function assertOutsideRepository(candidate) {
  const resolved = path.resolve(candidate);
  if (!path.isAbsolute(candidate)) fail("backup_directory_must_be_absolute");
  if (isInside(repoRoot(), resolved)) fail("backup_directory_must_be_outside_repository");
  const probe = spawnSync("git", ["-C", resolved, "rev-parse", "--show-toplevel"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  if (probe.status === 0) fail("backup_directory_must_not_be_inside_any_git_worktree");
  return resolved;
}

function ensurePrivateDirectory(candidate, { create = false } = {}) {
  const resolved = assertOutsideRepository(candidate);
  if (create) fs.mkdirSync(resolved, { recursive: true, mode: 0o700 });
  const stat = fs.statSync(resolved);
  if (!stat.isDirectory()) fail("backup_path_is_not_directory");
  if (create) fs.chmodSync(resolved, 0o700);
  if ((stat.mode & 0o077) !== 0) fail("backup_directory_permissions_must_be_owner_only");
  return resolved;
}

function assertProductionConnection(raw, password) {
  if (!raw) fail("SKILLMINT_PRODUCTION_DB_URL_is_required");
  if (!password) fail("SKILLMINT_PRODUCTION_DB_PASSWORD_is_required");
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    fail("production_database_url_invalid");
  }
  if (!new Set(["postgres:", "postgresql:"]).has(parsed.protocol)) {
    fail("production_database_url_protocol_invalid");
  }
  const username = decodeURIComponent(parsed.username);
  const isDirect = parsed.hostname === `db.${EXPECTED_PROJECT_REF}.supabase.co`
    && username === "postgres"
    && new Set(["", "5432"]).has(parsed.port);
  const isSessionPooler = SESSION_POOLER_HOST.test(parsed.hostname)
    && username === `postgres.${EXPECTED_PROJECT_REF}`
    && parsed.port === "5432";
  if ((!isDirect && !isSessionPooler) || parsed.pathname !== "/postgres") {
    fail("production_database_url_project_ref_mismatch");
  }
  if (parsed.password || parsed.searchParams.has("password")) {
    fail("production_database_url_must_not_contain_password");
  }
  return { connectionString: raw, password };
}

function assertPinnedCli() {
  const result = run("supabase", ["--version"]);
  assert.equal(result.stdout.trim(), EXPECTED_CLI_VERSION, "unexpected Supabase CLI version");
}

function sha256(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

function fileEvidence(directory) {
  return Object.fromEntries(BACKUP_FILES.map((name) => {
    const filePath = path.join(directory, name);
    const stat = fs.statSync(filePath);
    assert.ok(stat.isFile() && stat.size > 0, `${name}_missing_or_empty`);
    return [name, { bytes: stat.size, sha256: sha256(filePath) }];
  }));
}

function postgresClientConfig({ connectionString, password }) {
  const parsed = new URL(connectionString);
  const sslRootCert = parsed.searchParams.get("sslrootcert");
  if (!sslRootCert) fail("production_database_sslrootcert_missing");
  return {
    host: parsed.hostname,
    port: Number(parsed.port || "5432"),
    database: parsed.pathname.slice(1),
    user: decodeURIComponent(parsed.username),
    password,
    ssl: {
      ca: fs.readFileSync(sslRootCert, "utf8"),
      rejectUnauthorized: true,
    },
    connectionTimeoutMillis: 15000,
  };
}

async function sourceEvidence(connection) {
  const client = new Client(postgresClientConfig(connection));
  await client.connect();
  try {
    await client.query("begin read only");
    const history = await client.query(
      "select version::text from supabase_migrations.schema_migrations order by version",
    );
    const tables = await client.query(
      "select tablename from pg_tables where schemaname = 'public' order by tablename",
    );
    const rowCounts = {};
    for (const table of EXPECTED_PUBLIC_TABLES) {
      const result = await client.query(`select count(*)::bigint::text as count from public.${table}`);
      rowCounts[`public.${table}`] = result.rows[0].count;
    }
    const authUsers = await client.query("select count(*)::bigint::text as count from auth.users");
    rowCounts["auth.users"] = authUsers.rows[0].count;
    await client.query("rollback");
    return {
      migrations: history.rows.map((row) => row.version),
      public_tables: tables.rows.map((row) => row.tablename),
      row_counts: rowCounts,
    };
  } finally {
    await client.end();
  }
}

function assertExpectedSource(evidence) {
  assert.deepEqual(evidence.migrations, EXPECTED_MIGRATIONS, "production_migration_history_drift");
  assert.deepEqual(evidence.public_tables, EXPECTED_PUBLIC_TABLES, "production_public_table_catalog_drift");
}

function dumpTransport(connectionString, password) {
  const common = ["db", "dump", "--db-url", connectionString];
  const childEnv = { ...process.env, PGPASSWORD: password };
  delete childEnv.SKILLMINT_PRODUCTION_DB_PASSWORD;
  return {
    common,
    options: {
      env: childEnv,
      redact: [connectionString, password],
    },
  };
}

function dump(connectionString, password, directory) {
  const { common, options } = dumpTransport(connectionString, password);
  run("supabase", [...common, "-f", path.join(directory, "roles.sql"), "--role-only"], options);
  run("supabase", [...common, "-f", path.join(directory, "schema.sql")], options);
  run("supabase", [
    ...common,
    "-f", path.join(directory, "data.sql"),
    "--use-copy",
    "--data-only",
    "-x", "storage.buckets_vectors",
    "-x", "storage.vector_indexes",
  ], options);
  run("supabase", [
    ...common,
    "-f", path.join(directory, "history_schema.sql"),
    "--schema", "supabase_migrations",
  ], options);
  run("supabase", [
    ...common,
    "-f", path.join(directory, "history_data.sql"),
    "--use-copy",
    "--data-only",
    "--schema", "supabase_migrations",
  ], options);
  for (const name of BACKUP_FILES) fs.chmodSync(path.join(directory, name), 0o600);
}

async function capture(directoryArg) {
  const directory = ensurePrivateDirectory(directoryArg, { create: true });
  if (fs.readdirSync(directory).length !== 0) fail("backup_directory_must_start_empty");
  const connection = assertProductionConnection(
    process.env.SKILLMINT_PRODUCTION_DB_URL,
    process.env.SKILLMINT_PRODUCTION_DB_PASSWORD,
  );
  assertPinnedCli();

  const before = await sourceEvidence(connection);
  assertExpectedSource(before);
  dump(connection.connectionString, connection.password, directory);
  const after = await sourceEvidence(connection);
  assertExpectedSource(after);
  assert.deepEqual(after, before, "production_changed_during_logical_backup_capture");

  const manifest = {
    format: 1,
    project_ref: EXPECTED_PROJECT_REF,
    captured_at: new Date().toISOString(),
    supabase_cli: EXPECTED_CLI_VERSION,
    source: after,
    files: fileEvidence(directory),
  };
  const manifestPath = path.join(directory, "recovery-manifest.json");
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o600 });
  process.stdout.write(`SKILLMINT_PRODUCTION_BACKUP_CAPTURE=PASS\nBACKUP_DIRECTORY=${directory}\n`);
}

function loadManifest(directory) {
  const manifestPath = path.join(directory, "recovery-manifest.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  assert.equal(manifest.project_ref, EXPECTED_PROJECT_REF, "backup_project_ref_mismatch");
  assert.equal(manifest.supabase_cli, EXPECTED_CLI_VERSION, "backup_cli_version_mismatch");
  assert.deepEqual(manifest.source?.migrations, EXPECTED_MIGRATIONS, "backup_migration_history_mismatch");
  assert.deepEqual(manifest.source?.public_tables, EXPECTED_PUBLIC_TABLES, "backup_public_tables_mismatch");
  const currentFiles = fileEvidence(directory);
  assert.deepEqual(currentFiles, manifest.files, "backup_file_integrity_mismatch");
  return manifest;
}

async function isPortOpen(port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: "127.0.0.1", port });
    const finish = (value) => {
      socket.destroy();
      resolve(value);
    };
    socket.setTimeout(500);
    socket.once("connect", () => finish(true));
    socket.once("timeout", () => finish(false));
    socket.once("error", () => finish(false));
  });
}

function localPsqlArgs(user = LOCAL_DATABASE.user) {
  return [
    "--host", LOCAL_DATABASE.host,
    "--port", String(LOCAL_DATABASE.port),
    "--username", user,
    "--dbname", LOCAL_DATABASE.database,
  ];
}

function localPsqlEnv() {
  return { ...process.env, PGPASSWORD: LOCAL_DATABASE.password };
}

function omitEmptyCopyBlocks(sql) {
  return sql.replace(/^COPY [^\n]+ FROM stdin;\n\\\.\n/gm, "-- empty COPY block omitted for managed-schema compatibility\n");
}

function prepareLocalManagedSchemaCompatibility() {
  const requiredColumns = [
    ["expires_at", "timestamp with time zone|YES|", "timestamptz"],
    ["link_token_hash", "text|YES|", "text"],
  ];
  for (const [name, expected, definition] of requiredColumns) {
    const column = run("psql", [
      ...localPsqlArgs("supabase_admin"),
      "--tuples-only",
      "--no-align",
      "--variable", "ON_ERROR_STOP=1",
      "--command", `
        select data_type || '|' || is_nullable || '|' || coalesce(column_default, '')
        from information_schema.columns
        where table_schema = 'auth'
          and table_name = 'one_time_tokens'
          and column_name = '${name}'
      `,
    ], { env: localPsqlEnv() }).stdout.trim();

    if (column === "") {
      run("psql", [
        ...localPsqlArgs("supabase_admin"),
        "--variable", "ON_ERROR_STOP=1",
        "--command", `alter table auth.one_time_tokens add column ${name} ${definition}`,
      ], { env: localPsqlEnv() });
      continue;
    }
    assert.equal(column, expected, `local_auth_one_time_tokens_${name}_contract_drift`);
  }
}

function restoreSql(directory) {
  const sourceData = fs.readFileSync(path.join(directory, "data.sql"), "utf8");
  const compatibleData = omitEmptyCopyBlocks(sourceData);
  run("psql", [
    ...localPsqlArgs("supabase_admin"),
    "--single-transaction",
    "--variable", "ON_ERROR_STOP=1",
    "--file", path.join(directory, "roles.sql"),
  ], { env: localPsqlEnv(), timeout: 300000 });
  run("psql", [
    ...localPsqlArgs(),
    "--single-transaction",
    "--variable", "ON_ERROR_STOP=1",
    "--file", path.join(directory, "schema.sql"),
    "--command", "SET session_replication_role = replica",
    "--file", "/dev/stdin",
    "--file", path.join(directory, "history_schema.sql"),
    "--file", path.join(directory, "history_data.sql"),
  ], {
    env: localPsqlEnv(),
    input: compatibleData,
    timeout: 300000,
    errorLabel: "logical_restore_failed_with_output_suppressed",
  });
}

function restoreGlobalEventTrigger() {
  run("psql", [
    ...localPsqlArgs("supabase_admin"),
    "--single-transaction",
    "--variable", "ON_ERROR_STOP=1",
    "--command", `
        alter role postgres superuser;

        do $restore_event_trigger_contract$
        declare
          target_count integer;
          target_oid oid;
        begin
          select count(*)::integer, min(p.oid)
          into target_count, target_oid
          from pg_catalog.pg_proc p
          join pg_catalog.pg_namespace n on n.oid = p.pronamespace
          where n.nspname = 'public'
            and p.proname = 'rls_auto_enable';

          if target_count <> 1 or not exists (
            select 1
            from pg_catalog.pg_proc p
            join pg_catalog.pg_language l on l.oid = p.prolang
            join pg_catalog.pg_roles r on r.oid = p.proowner
            where p.oid = target_oid
            and p.pronargs = 0
            and pg_catalog.pg_get_function_identity_arguments(p.oid) = ''
            and pg_catalog.pg_get_function_result(p.oid) = 'event_trigger'
            and l.lanname = 'plpgsql'
            and p.provolatile = 'v'
            and p.prosecdef
            and p.proconfig is not distinct from array['search_path=pg_catalog']::text[]
            and r.rolname = 'postgres'
          ) then
            raise exception 'public.rls_auto_enable() does not match the exact recovery contract';
          end if;

          if exists (
            select 1
            from pg_catalog.pg_event_trigger
            where evtname = 'ensure_rls' or evtfoid = target_oid
          ) then
            raise exception 'unexpected pre-existing ensure_rls event-trigger state';
          end if;
        end;
        $restore_event_trigger_contract$;

        create event trigger ensure_rls
          on ddl_command_end
          when tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
          execute function public.rls_auto_enable();

        alter event trigger ensure_rls owner to postgres;

        alter role postgres nosuperuser;
    `,
  ], { env: localPsqlEnv() });
}

async function localEvidence() {
  const client = new Client({ ...LOCAL_DATABASE, connectionTimeoutMillis: 10000 });
  await client.connect();
  try {
    const history = await client.query(
      "select version::text from supabase_migrations.schema_migrations order by version",
    );
    const tables = await client.query(
      "select tablename from pg_tables where schemaname = 'public' order by tablename",
    );
    const rowCounts = {};
    for (const table of EXPECTED_PUBLIC_TABLES) {
      const result = await client.query(`select count(*)::bigint::text as count from public.${table}`);
      rowCounts[`public.${table}`] = result.rows[0].count;
    }
    const authUsers = await client.query("select count(*)::bigint::text as count from auth.users");
    rowCounts["auth.users"] = authUsers.rows[0].count;
    const functionContract = await client.query(`
      select p.prosecdef,
             r.rolname as owner,
             coalesce(array_to_string(p.proconfig, ','), '') as config
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      join pg_roles r on r.oid = p.proowner
      where n.nspname = 'public' and p.proname = 'rls_auto_enable'
    `);
    const accountDeletionContract = await client.query(`
      select p.prosecdef,
             r.rolname as owner,
             p.proconfig as configuration,
             pg_catalog.pg_get_function_result(p.oid) as result_type,
             pg_catalog.has_function_privilege('anon', p.oid, 'EXECUTE') as anon_execute,
             pg_catalog.has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_execute,
             pg_catalog.has_function_privilege('service_role', p.oid, 'EXECUTE') as service_role_execute,
             p.proacl::text as acl,
             pg_catalog.strpos(pg_catalog.pg_get_functiondef(p.oid), 'candidate_job_lifecycle') > 0 as has_v14_lifecycle,
             pg_catalog.strpos(pg_catalog.pg_get_functiondef(p.oid), 'recruiter_role_evidence_maps') > 0 as has_recruiter_maps,
             pg_catalog.strpos(pg_catalog.pg_get_functiondef(p.oid), 'candidate_evidence_reviews') > 0 as has_candidate_reviews
      from pg_catalog.pg_proc p
      join pg_catalog.pg_namespace n on n.oid = p.pronamespace
      join pg_catalog.pg_roles r on r.oid = p.proowner
      where n.nspname = 'public'
        and p.proname = 'prepare_account_deletion'
        and pg_catalog.pg_get_function_identity_arguments(p.oid) = 'target_user_id uuid'
    `);
    const triggerContract = await client.query(`
      select evtname, evtevent, evtenabled, r.rolname as owner,
             array_to_string(evttags, ',') as tags
      from pg_event_trigger e
      join pg_roles r on r.oid = e.evtowner
      where evtname = 'ensure_rls'
    `);
    const rls = await client.query(`
      select relname, relrowsecurity
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r'
      order by relname
    `);
    const localRoles = await client.query(`
      select rolname, rolsuper
      from pg_roles
      where rolname in ('postgres', 'supabase_admin')
      order by rolname
    `);
    return {
      migrations: history.rows.map((row) => row.version),
      public_tables: tables.rows.map((row) => row.tablename),
      row_counts: rowCounts,
      function_contract: functionContract.rows,
      account_deletion_contract: accountDeletionContract.rows,
      trigger_contract: triggerContract.rows,
      rls: rls.rows,
      local_roles: localRoles.rows,
    };
  } finally {
    await client.end();
  }
}

async function restore(directoryArg) {
  if (process.env.SKILLMINT_ALLOW_LOCAL_RECOVERY_RESTORE !== RESTORE_CONFIRMATION) {
    fail(`local_restore_not_authorized:set_SKILLMINT_ALLOW_LOCAL_RECOVERY_RESTORE=${RESTORE_CONFIRMATION}`);
  }
  const directory = ensurePrivateDirectory(directoryArg);
  const manifest = loadManifest(directory);
  assertPinnedCli();
  run("psql", ["--version"]);
  if (await isPortOpen(LOCAL_DATABASE.port)) fail("local_postgres_port_54322_already_in_use");

  const workdir = fs.mkdtempSync(path.join(os.tmpdir(), "skillmint-recovery-drill-"));
  let started = false;
  try {
    run("supabase", ["init"], { cwd: workdir });
    run("supabase", ["start"], { cwd: workdir, timeout: 300000 });
    started = true;
    prepareLocalManagedSchemaCompatibility();
    restoreSql(directory);
    restoreGlobalEventTrigger();
    const restored = await localEvidence();
    assert.deepEqual(restored.migrations, EXPECTED_MIGRATIONS, "restored_migration_history_mismatch");
    assert.deepEqual(restored.public_tables, EXPECTED_PUBLIC_TABLES, "restored_public_table_catalog_mismatch");
    assert.deepEqual(restored.row_counts, manifest.source.row_counts, "restored_row_count_mismatch");
    assert.equal(restored.function_contract.length, 1, "restored_rls_auto_enable_function_missing");
    assert.equal(restored.function_contract[0].owner, "postgres", "restored_rls_auto_enable_owner_mismatch");
    assert.equal(restored.function_contract[0].prosecdef, true, "restored_rls_auto_enable_security_definer_mismatch");
    assert.match(
      restored.function_contract[0].config,
      /search_path=pg_catalog/,
      "restored_rls_auto_enable_search_path_mismatch",
    );
    assert.deepEqual(restored.account_deletion_contract, [{
      prosecdef: true,
      owner: "postgres",
      configuration: ["search_path=pg_catalog"],
      result_type:
        "TABLE(profiles_deleted integer, resume_analyses_deleted integer, job_matches_deleted integer, career_snapshots_deleted integer, beta_feedback_deleted integer, active_resume_selections_deleted integer, verified_absent boolean)",
      anon_execute: false,
      authenticated_execute: false,
      service_role_execute: true,
      acl: "{postgres=X/postgres,service_role=X/postgres}",
      has_v14_lifecycle: true,
      has_recruiter_maps: false,
      has_candidate_reviews: false,
    }], "restored account-deletion contract mismatch");
    assert.equal(restored.trigger_contract.length, 1, "restored_ensure_rls_trigger_missing");
    assert.equal(restored.trigger_contract[0].evtevent, "ddl_command_end", "restored_event_trigger_event_mismatch");
    assert.equal(restored.trigger_contract[0].evtenabled, "O", "restored_event_trigger_disabled");
    assert.equal(restored.trigger_contract[0].owner, "postgres", "restored_event_trigger_owner_mismatch");
    assert.deepEqual(restored.trigger_contract[0].tags, [
      "CREATE TABLE",
      "CREATE TABLE AS",
      "SELECT INTO",
    ].join(","), "restored_event_trigger_tags_mismatch");
    assert.deepEqual(restored.local_roles, [
      { rolname: "postgres", rolsuper: false },
      { rolname: "supabase_admin", rolsuper: true },
    ], "restored_local_role_privilege_mismatch");
    assert.ok(restored.rls.every((row) => row.relrowsecurity === true), "restored_public_table_without_rls");
    process.stdout.write(`SKILLMINT_PRODUCTION_RECOVERY_DRILL=PASS\nSOURCE_CAPTURED_AT=${manifest.captured_at}\n`);
  } finally {
    if (started) {
      spawnSync("supabase", ["stop", "--no-backup"], {
        cwd: workdir,
        stdio: "ignore",
        timeout: 120000,
      });
    }
    fs.rmSync(workdir, { recursive: true, force: true });
  }
}

function selfTest() {
  assert.equal(EXPECTED_MIGRATIONS.at(-1), "20260912001400");
  assert.equal(EXPECTED_MIGRATIONS.length, 16);
  assert.equal(EXPECTED_PUBLIC_TABLES.length, 14);
  assert.throws(
    () => assertProductionConnection("not-a-database-url", "synthetic-password"),
    /database_url_invalid/,
  );
  const credentialedUrl = new URL(
    `postgresql://postgres.${EXPECTED_PROJECT_REF}@aws-0-synthetic.pooler.supabase.com:5432/postgres`,
  );
  credentialedUrl.password = "synthetic-password";
  assert.throws(
    () => assertProductionConnection(credentialedUrl.toString(), "synthetic-password"),
    /must_not_contain_password/,
  );
  const syntheticConnection = assertProductionConnection(
    `postgresql://postgres.${EXPECTED_PROJECT_REF}@aws-0-synthetic.pooler.supabase.com:5432/postgres?sslmode=verify-full`,
    "synthetic-password-over-128-bytes-is-transported-separately-".repeat(3),
  );
  assert.equal(new URL(syntheticConnection.connectionString).password, "");
  assert.ok(syntheticConnection.password.length > 128);
  const syntheticTransport = dumpTransport(
    syntheticConnection.connectionString,
    syntheticConnection.password,
  );
  assert.ok(!syntheticTransport.common.join("\0").includes(syntheticConnection.password));
  assert.equal(syntheticTransport.options.env.PGPASSWORD, syntheticConnection.password);
  assert.equal(syntheticTransport.options.env.SKILLMINT_PRODUCTION_DB_PASSWORD, undefined);
  const syntheticConfig = postgresClientConfig({
    ...syntheticConnection,
    connectionString: `${syntheticConnection.connectionString}&sslrootcert=${encodeURIComponent(import.meta.filename)}`,
  });
  assert.equal(typeof syntheticConfig.password, "string");
  assert.equal(syntheticConfig.password, syntheticConnection.password);
  assert.equal(syntheticConfig.ssl.rejectUnauthorized, true);
  const copyFixture = "COPY public.empty_table (id) FROM stdin;\n\\.\n"
    + "COPY public.nonempty_table (id) FROM stdin;\n1\n\\.\n";
  const compatibleFixture = omitEmptyCopyBlocks(copyFixture);
  assert.ok(!compatibleFixture.includes("public.empty_table"));
  assert.ok(compatibleFixture.includes("COPY public.nonempty_table"));
  assert.ok(compatibleFixture.includes("\n1\n\\.\n"));
  const syntheticSensitiveInput = "synthetic-sensitive-row-value";
  assert.throws(
    () => run(process.execPath, [
      "-e",
      "process.stdin.resume(); process.stdin.on('data', value => process.stderr.write(value)); process.stdin.on('end', () => process.exit(1));",
    ], { input: syntheticSensitiveInput, errorLabel: "synthetic_output_suppressed" }),
    (error) => error instanceof Error
      && error.message === `${process.execPath}_failed:synthetic_output_suppressed`
      && !error.message.includes(syntheticSensitiveInput),
  );
  assert.match(
    prepareLocalManagedSchemaCompatibility.toString(),
    /alter table auth\.one_time_tokens add column \$\{name\} \$\{definition\}/,
  );
  assert.match(restoreGlobalEventTrigger.toString(), /create event trigger ensure_rls/);
  assert.match(restoreGlobalEventTrigger.toString(), /--single-transaction/);
  assert.match(restoreGlobalEventTrigger.toString(), /alter role postgres nosuperuser/);
  assert.throws(() => assertOutsideRepository(path.join(repoRoot(), "recovery-private")), /outside_repository/);
  const outside = path.join(os.tmpdir(), `skillmint-recovery-self-test-${process.pid}-${Date.now()}`);
  fs.mkdirSync(outside, { mode: 0o700 });
  try {
    assert.equal(ensurePrivateDirectory(outside), outside);
  } finally {
    fs.rmSync(outside, { recursive: true, force: true });
  }
  process.stdout.write("PRODUCTION_LOGICAL_RECOVERY_DRILL_SELF_TEST=PASS\n");
}

async function main() {
  const [mode, directory] = process.argv.slice(2);
  if (mode === "--self-test") return selfTest();
  if (mode === "--capture" && directory) return capture(directory);
  if (mode === "--restore" && directory) return restore(directory);
  fail(
    "usage: node scripts/production-logical-recovery-drill.mjs --self-test | --capture /absolute/private/dir | --restore /absolute/private/dir",
  );
}

main().catch((error) => {
  console.error(redact(
    error instanceof Error ? error.message : error,
    [process.env.SKILLMINT_PRODUCTION_DB_PASSWORD],
  ));
  process.exitCode = 1;
});
