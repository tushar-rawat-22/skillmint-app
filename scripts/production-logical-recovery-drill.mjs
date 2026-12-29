import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { spawn, spawnSync } from "node:child_process";
import pg from "pg";
import { DATA_EXCLUDED_SCHEMAS, canonicalBuildIdConstraint, digest, publicCatalog, qualified, recoveryCounts, roleEvidence, sequencePlan,
  snapshotArgument, synchronizedCapture } from "./recovery-snapshot.mjs";

const { Client } = pg;

const EXPECTED_PROJECT_REF = "iylxqtpnhgckdbomfvtz";
const EXPECTED_CLI_VERSION = "2.109.1";
const DUMP_IMAGE = "public.ecr.aws/supabase/postgres@sha256:80d7b27c3e8d77cfa7226eee9508671796da214781ff15a35b3670d7ad5ee453";
const CONTAINER_ROOT_CA = "/tmp/skillmint-production-root-ca.pem";
const SESSION_POOLER_HOST = /^(?:aws|gcp|azure)-[0-9]+-[a-z0-9-]+\.pooler\.supabase\.com$/;
const RESTORE_CONFIRMATION = "YES_RESTORE_SKILLMINT_BACKUP_TO_ISOLATED_LOCAL_DB";
const LOCAL_DATABASE = Object.freeze({
  host: "127.0.0.1",
  port: 54322,
  database: "postgres",
  user: "postgres",
  password: "postgres",
});
const HISTORICAL_MIGRATIONS = Object.freeze([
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
const REPAIR_VERSION = "20261210171711";
const PROFILE_NAMES = Object.freeze(["pre-repair-v15", "post-repair-v15"]);
let recoveryProfile = "post-repair-v15";
let syntheticRestoreDiagnostics = false;

function expectedMigrations(profile = recoveryProfile) {
  assert.ok(PROFILE_NAMES.includes(profile), "unknown_recovery_profile");
  return profile === "pre-repair-v15"
    ? [...HISTORICAL_MIGRATIONS]
    : [...HISTORICAL_MIGRATIONS, REPAIR_VERSION];
}

function expectedDeletionBody(profile = recoveryProfile) {
  const source = profile === "pre-repair-v15"
    ? "supabase/migrations/20260912001400_schema_v14_candidate_job_lifecycle.sql"
    : "supabase/migrations/20261210171711_restore_v11_account_deletion_cleanup.sql";
  const expectedHash = profile === "pre-repair-v15"
    ? "fef568bee5dfcd8e5a8a361c8da726026ed7c95c2ad9778fca7746530e3c650b"
    : "ca0343893b9999bac1fec4386682e10d7afdc2dee2561fd510705e5ee3218b74";
  const file = path.join(import.meta.dirname, "..", source);
  assert.equal(sha256(file), expectedHash, "recovery_profile_sql_hash_drift");
  const sql = fs.readFileSync(file, "utf8");
  const definition = sql.slice(sql.indexOf("create or replace function public.prepare_account_deletion("));
  const match = definition.match(/as \$\$([\s\S]*?)\$\$;/u);
  assert.ok(match, "recovery_profile_function_body_missing");
  return crypto.createHash("sha256").update(match[1]).digest("hex");
}

async function deletionContract(client) {
  const result = await client.query(`
    select p.prosecdef, r.rolname as owner, p.proconfig as configuration,
           pg_catalog.pg_get_function_result(p.oid) as result_type,
           pg_catalog.has_function_privilege('anon', p.oid, 'EXECUTE') as anon_execute,
           pg_catalog.has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_execute,
           pg_catalog.has_function_privilege('service_role', p.oid, 'EXECUTE') as service_role_execute,
           exists (select 1 from pg_catalog.aclexplode(coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
                   where a.grantee = 0 and a.privilege_type = 'EXECUTE') as public_execute,
           p.prosrc as body
    from pg_catalog.pg_proc p
    join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    join pg_catalog.pg_roles r on r.oid = p.proowner
    where n.nspname = 'public' and p.proname = 'prepare_account_deletion'
      and pg_catalog.pg_get_function_identity_arguments(p.oid) = 'target_user_id uuid'
  `);
  return result.rows.map(({ body, ...contract }) => ({
    ...contract,
    body_sha256: crypto.createHash("sha256").update(body).digest("hex"),
  }));
}

function expectedDeletionContract(profile = recoveryProfile) {
  return [{
    prosecdef: true,
    owner: "postgres",
    configuration: ["search_path=pg_catalog"],
    result_type: "TABLE(profiles_deleted integer, resume_analyses_deleted integer, job_matches_deleted integer, career_snapshots_deleted integer, beta_feedback_deleted integer, active_resume_selections_deleted integer, verified_absent boolean)",
    anon_execute: false,
    authenticated_execute: false,
    service_role_execute: true,
    public_execute: false,
    body_sha256: expectedDeletionBody(profile),
  }];
}

function assertDeletionContract(contract, profile = recoveryProfile) {
  assert.deepEqual(contract, expectedDeletionContract(profile), "account_deletion_recovery_profile_mismatch");
}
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
  const stat = fs.lstatSync(resolved);
  if (!stat.isDirectory() || stat.isSymbolicLink() || stat.uid !== process.getuid()) fail("backup_path_must_be_owner_directory_not_symlink");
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
  const allowedParameters = new Set(["sslmode", "sslrootcert"]);
  for (const key of parsed.searchParams.keys()) {
    if (!allowedParameters.has(key)) fail(`production_database_url_parameter_not_allowed:${key}`);
  }
  if (parsed.searchParams.getAll("sslmode").length !== 1
      || parsed.searchParams.get("sslmode") !== "verify-full") {
    fail("production_database_sslmode_must_be_verify_full");
  }
  if (parsed.searchParams.getAll("sslrootcert").length !== 1) {
    fail("production_database_sslrootcert_must_be_unique");
  }
  const sslRootCert = parsed.searchParams.get("sslrootcert");
  if (!sslRootCert || !path.isAbsolute(sslRootCert)) {
    fail("production_database_sslrootcert_must_be_absolute");
  }
  if (/[,\r\n\0]/.test(sslRootCert)) {
    fail("production_database_sslrootcert_contains_unsafe_character");
  }
  const rootCertStat = fs.lstatSync(sslRootCert);
  if (!rootCertStat.isFile() || rootCertStat.isSymbolicLink()) {
    fail("production_database_sslrootcert_must_be_regular_file");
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
      minVersion: "TLSv1.2",
    },
    connectionTimeoutMillis: 15000,
    statement_timeout: 60000,
    query_timeout: 65000,
  };
}

async function readSourceEvidence(client, { existingTransaction = false } = {}) {
  if (!existingTransaction) await client.query("begin isolation level repeatable read read only");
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
    return {
      migrations: history.rows.map((row) => row.version),
      public_tables: tables.rows.map((row) => row.tablename),
      row_counts: rowCounts,
      account_deletion_profile: await deletionContract(client),
    };
  } finally {
    if (!existingTransaction) await client.query("rollback");
  }
}

async function readDriftEvidence(client) {
  // Deliberately fresh, not imported: this is a post-capture drift tripwire,
  // not the snapshot-bound source inventory used to certify the dump.
  await client.query("begin isolation level repeatable read read only");
  try {
    return { roles: await roleEvidence(client), catalog: await publicCatalog(client) };
  } finally { await client.query("rollback"); }
}

function assertExpectedSource(evidence) {
  assert.deepEqual(evidence.migrations, expectedMigrations(), "production_migration_history_drift");
  assert.deepEqual(evidence.public_tables, EXPECTED_PUBLIC_TABLES, "production_public_table_catalog_drift");
  assertDeletionContract(evidence.account_deletion_profile);
}

function dumpTransport(connectionString, password, { network = "host" } = {}) {
  const parsed = new URL(connectionString);
  const sslRootCert = parsed.searchParams.get("sslrootcert");
  const generatorEnv = { ...process.env };
  for (const key of Object.keys(generatorEnv)) if (key.startsWith("PG")) delete generatorEnv[key];
  delete generatorEnv.SKILLMINT_PRODUCTION_DB_PASSWORD;
  const childEnv = {
    ...generatorEnv,
    PGPASSWORD: password,
    PGSSLMODE: "verify-full",
    PGSSLROOTCERT: CONTAINER_ROOT_CA,
    PGSSLMINPROTOCOLVERSION: "TLSv1.2",
  };
  delete childEnv.SKILLMINT_PRODUCTION_DB_PASSWORD;
  return {
    generatorEnv,
    childEnv,
    sslRootCert,
    dockerPrefix: [
      "run", "--rm", "--network", network,
      "--mount", `type=bind,src=${sslRootCert},dst=${CONTAINER_ROOT_CA},readonly`,
      "--env", "PGPASSWORD",
      "--env", "PGSSLMODE",
      "--env", "PGSSLROOTCERT",
      "--env", "PGSSLMINPROTOCOLVERSION",
      DUMP_IMAGE,
    ],
  };
}

function generatedDumpScript(connectionString, flags, generatorEnv, snapshot, syntheticLocal = false) {
  const result = run("supabase", ["db", "dump", "--db-url", connectionString, "--dry-run", ...flags], {
    env: generatorEnv,
    redact: [connectionString],
  });
  if (syntheticLocal) assert.ok(connectionString.startsWith("postgresql://postgres@127.0.0.1:54322/postgres?"), "synthetic_dump_target_invalid");
  const marker = syntheticLocal ? 'export PGPASSWORD="postgres"' : 'export PGPASSWORD=""';
  assert.equal(result.stdout.split(marker).length, 2, "unexpected_cli_dump_password_export");
  assert.ok(!result.stdout.includes("PGSSLMODE"), "unexpected_cli_dump_tls_export");
  let script = result.stdout.replace(marker, [
    'export PGPASSWORD="$PGPASSWORD"',
    'export PGSSLMODE="$PGSSLMODE"',
    'export PGSSLROOTCERT="$PGSSLROOTCERT"',
    'export PGSSLMINPROTOCOLVERSION="$PGSSLMINPROTOCOLVERSION"',
  ].join("\n"));
  if (snapshot !== undefined) {
    const argument = snapshotArgument(snapshot);
    assert.equal(script.split("\npg_dump \\\n").length, 2, "snapshot_requires_exactly_one_pg_dump");
    assert.ok(!script.includes("pg_dumpall"), "snapshot_pg_dumpall_unsupported");
    if (flags.includes("--data-only") && !flags.includes("--schema")) {
      assert.ok(script.includes(`--exclude-schema "${DATA_EXCLUDED_SCHEMAS}"`), "snapshot_data_scope_drift");
    }
    // This function sees the actual argv immediately before executing pg_dump.
    // No password, data or snapshot identifier is printed by the assertion.
    const guard = `\npg_dump() {\n  local matches=0 arg\n  for arg in "$@"; do\n    if [[ "$arg" == --snapshot=* ]]; then\n      [[ "$arg" == '${argument}' ]] || return 91\n      matches=$((matches + 1))\n    fi\n  done\n  [[ "$matches" == 1 && "$PGSSLMODE" == verify-full && "$PGSSLMINPROTOCOLVERSION" == TLSv1.2 ]] || return 92\n  command pg_dump "$@"\n}\n`;
    script = script.replace("\npg_dump \\\n", `${guard}\npg_dump ${argument} \\\n`);
  }
  return script;
}

function snapshotSequenceSql(sql, sequences) {
  const allowed = new Set(sequences.flatMap(({ sequence }) => [qualified(sequence),
    /^[a-z_][a-z0-9_]*$/u.test(sequence.schema) && /^[a-z_][a-z0-9_]*$/u.test(sequence.name)
      ? `${sequence.schema}.${sequence.name}` : qualified(sequence)]));
  let copy = false;
  return sql.split("\n").map((line) => {
    if (copy) { if (line === "\\.") copy = false; return line; }
    if (/^COPY .* FROM stdin;$/u.test(line)) { copy = true; return line; }
    if (!line.startsWith("SELECT pg_catalog.setval(")) return line;
    const match = line.match(/^SELECT pg_catalog\.setval\('((?:[^']|'')+)', -?[0-9]+, (?:true|false)\);$/u);
    assert.ok(match && allowed.has(match[1].replaceAll("''", "'")), "unreviewed_sequence_set_statement");
    return "-- Allocator reconstructed from snapshot-owned column maximum; live sequence state excluded.";
  }).join("\n");
}

async function secureDumpFile(connectionString, password, filePath, flags, transportOptions = {}) {
  const transport = dumpTransport(connectionString, password, transportOptions);
  const script = generatedDumpScript(connectionString, flags, transport.generatorEnv, transportOptions.snapshot, transportOptions.syntheticLocal);
  // CLI generation is local and bounded but synchronous. Deliver pending exporter
  // loss/deadline events before creating output or starting a dump subprocess.
  await new Promise((resolve) => setImmediate(resolve));
  assert.ok(!transportOptions.signal?.aborted, "snapshot_exporter_lost_or_deadline");
  const output = fs.openSync(filePath, "wx", 0o600);
  const container = `skillmint-dump-${process.pid}-${crypto.randomBytes(6).toString("hex")}`;
  let succeeded = false;
  let syntheticError = "";
  const syntheticDiagnostics = transportOptions.syntheticDiagnostics === true;
  if (syntheticDiagnostics) {
    assert.equal(password, "synthetic-only-password", "synthetic_diagnostics_password_guard");
    assert.match(new URL(connectionString).hostname, /^(skillmint-tls-|synthetic-hostname-mismatch)/u, "synthetic_diagnostics_host_guard");
  }
  try {
    succeeded = await new Promise((resolve) => {
      const child = spawn("docker", [...transport.dockerPrefix.slice(0, 2), "--name", container,
        ...transport.dockerPrefix.slice(2), "bash", "-c", script, "--"], {
        env: transport.childEnv, stdio: ["ignore", output, syntheticDiagnostics ? "pipe" : "ignore"],
        signal: transportOptions.signal, timeout: 180000,
      });
      if (syntheticDiagnostics) child.stderr.on("data", (chunk) => {
        syntheticError = (syntheticError + chunk.toString()).slice(-4000);
      });
      child.once("error", () => resolve(false));
      child.once("close", (code) => resolve(code === 0 && !transportOptions.signal?.aborted));
    });
  } finally {
    if (!succeeded) spawnSync("docker", ["rm", "--force", container], { stdio: "ignore", timeout: 15000 });
    fs.closeSync(output);
  }
  if (!succeeded) {
    fs.rmSync(filePath, { force: true });
    fail("secure_pg_dump_subprocess_failed" + (syntheticDiagnostics
      ? `:synthetic_fixture_only:${redact(syntheticError, [password, connectionString])}` : ""));
  }
  if (transportOptions.snapshot && flags.includes("--data-only")) {
    fs.writeFileSync(filePath, snapshotSequenceSql(fs.readFileSync(filePath, "utf8"), transportOptions.sequences ?? []), { mode: 0o600 });
  }
}

async function dump(client, connection, directory, options = {}) {
  return synchronizedCapture(client, async ({ snapshot, signal, tables, sequences, roles, assertAlive }) => {
    const source = await readSourceEvidence(client, { existingTransaction: true });
    assertExpectedSource(source);
    source.recovery_counts = await recoveryCounts(client, tables);
    source.public_catalog = await publicCatalog(client);
    source.provider_roles = roles;
    source.sequences = sequences;
    // No global pg_dumpall: provider roles are NOT backed up or recreated.
    fs.writeFileSync(path.join(directory, "roles.sql"), "-- Format 3: provider baseline required; global roles are not backed up.\nRESET ALL;\n", { mode: 0o600, flag: "wx" });
    const components = [
      ["schema.sql", []],
      ["data.sql", ["--use-copy", "--data-only", "-x", "storage.buckets_vectors", "-x", "storage.vector_indexes"]],
      ["history_schema.sql", ["--schema", "supabase_migrations"]],
      ["history_data.sql", ["--use-copy", "--data-only", "--schema", "supabase_migrations"]],
    ];
    for (const [name, flags] of components) {
      await assertAlive();
      await secureDumpFile(connection.connectionString, connection.password, path.join(directory, name), flags,
        { ...options, snapshot, sequences, signal });
      if (flags.includes("--data-only")) {
        assert.ok(!/^SELECT pg_catalog\.setval\(/mu.test(fs.readFileSync(path.join(directory, name), "utf8")),
          "unsynchronized_sequence_value_in_dump");
      }
    }
    // This comparison is a drift tripwire, NOT evidence that no transient DDL occurred.
    const observer = new Client(options.observerConfig ?? postgresClientConfig(connection));
    observer.on("error", () => {});
    await observer.connect();
    try {
      const observed = await readDriftEvidence(observer);
      assert.equal(digest(observed.roles), digest(roles), "snapshot_global_role_drift");
      assert.equal(digest(observed.catalog), digest(source.public_catalog), "snapshot_catalog_drift");
    } finally { await observer.end(); }
    return source;
  }, { timeoutMs: options.timeoutMs ?? 600000 });
}

async function capture(directoryArg) {
  assert.equal(recoveryProfile, "post-repair-v15", "new_capture_requires_current_post_repair_profile");
  const authority = revisedCaptureAuthority();
  const directory = ensurePrivateDirectory(directoryArg, { create: true });
  if (fs.readdirSync(directory).length !== 0) fail("backup_directory_must_start_empty");
  const connection = assertProductionConnection(
    process.env.SKILLMINT_PRODUCTION_DB_URL,
    process.env.SKILLMINT_PRODUCTION_DB_PASSWORD,
  );
  assertPinnedCli();

  const client = new Client(postgresClientConfig(connection));
  client.on("error", () => {}); // Loss is also observed by synchronizedCapture; never log server output.
  await client.connect();
  let source;
  try {
    source = await dump(client, connection, directory, { timeoutMs: Math.min(600000, authority.cutoff - Date.now()) });
    revisedCaptureAuthority();
  } finally { await client.end(); }

  const manifest = {
    format: 3,
    provenance: "production",
    recovery_profile: recoveryProfile,
    project_ref: EXPECTED_PROJECT_REF,
    captured_at: new Date().toISOString(),
    supabase_cli: EXPECTED_CLI_VERSION,
    consistency: "exported-snapshot-v1-bounded-database",
    source,
    files: fileEvidence(directory),
  };
  const manifestPath = path.join(directory, "recovery-manifest.json");
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o600 });
  process.stdout.write(`SKILLMINT_PRODUCTION_BACKUP_CAPTURE=PASS\nBACKUP_DIRECTORY=${directory}\n`);
}

function revisedCaptureAuthority() {
  const file = process.env.SKILLMINT_SYNCHRONIZED_RECOVERY_AUTHORIZATION;
  assert.ok(file, "fresh_synchronized_recovery_authorization_required");
  assertOutsideRepository(path.dirname(file));
  const stat = fs.lstatSync(file);
  assert.ok(stat.isFile() && !stat.isSymbolicLink() && (stat.mode & 0o077) === 0
    && stat.uid === process.getuid(), "recovery_authority_must_be_private_regular_owner_file");
  const authority = JSON.parse(fs.readFileSync(file, "utf8"));
  return validateRevisedAuthority(authority, digest([
    sha256(import.meta.filename), sha256(path.join(import.meta.dirname, "recovery-snapshot.mjs")),
  ]));
}

function validateRevisedAuthority(authority, procedureHash, now = Date.now()) {
  assert.equal(authority.scope, "synchronized-recovery-only", "recovery_authority_scope_invalid");
  assert.equal(authority.procedure_sha256, procedureHash, "recovery_authority_procedure_mismatch");
  assert.ok(typeof authority.ddl_role_freeze_evidence === "string" && authority.ddl_role_freeze_evidence.length >= 30,
    "independent_ddl_role_freeze_evidence_required");
  const start = Date.parse(authority.start);
  const end = Date.parse(authority.end);
  const retention = Date.parse(authority.retention_deadline);
  const cutoff = end - 30 * 60000;
  assert.ok(Number.isFinite(start) && Number.isFinite(end) && end > start && end - start <= 150 * 60000,
    "recovery_authority_window_invalid");
  assert.ok(Number.isFinite(retention) && retention >= end && retention <= start + 24 * 3600000,
    "recovery_authority_retention_invalid");
  assert.ok([authority.operator, authority.recovery_owner].every((value) => typeof value === "string" && value.trim().length > 0),
    "recovery_authority_named_owner_required");
  assert.ok(now >= start && now < cutoff, "recovery_authority_not_active_or_cleanup_reserve");
  assert.ok(cutoff - now >= 10 * 60000, "insufficient_capture_and_failure_budget");
  return { cutoff };
}

function loadManifest(directory) {
  const manifestPath = path.join(directory, "recovery-manifest.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const provenance = manifestProvenance(manifest);
  if (manifest.format === 3) {
    assert.equal(manifest.consistency, "exported-snapshot-v1-bounded-database", "backup_consistency_required");
    assert.ok(manifest.source?.provider_roles && manifest.source?.public_catalog
      && manifest.source?.recovery_counts && Array.isArray(manifest.source?.sequences), "snapshot_manifest_incomplete");
  }
  assert.equal(manifest.project_ref, EXPECTED_PROJECT_REF, "backup_project_ref_mismatch");
  assert.equal(manifest.supabase_cli, EXPECTED_CLI_VERSION, "backup_cli_version_mismatch");
  assert.equal(manifest.recovery_profile ?? "pre-repair-v15", recoveryProfile, "backup_recovery_profile_mismatch");
  assert.deepEqual(manifest.source?.migrations, expectedMigrations(), "backup_migration_history_mismatch");
  if (recoveryProfile === "post-repair-v15") assertDeletionContract(manifest.source?.account_deletion_profile);
  assert.deepEqual(manifest.source?.public_tables, EXPECTED_PUBLIC_TABLES, "backup_public_tables_mismatch");
  const currentFiles = fileEvidence(directory);
  assert.deepEqual(currentFiles, manifest.files, "backup_file_integrity_mismatch");
  return { ...manifest, provenance };
}

function manifestProvenance(manifest) {
  if (manifest.format === 1) {
    assert.equal(recoveryProfile, "pre-repair-v15", "legacy_manifest_requires_explicit_historical_profile");
    assert.equal(manifest.provenance, undefined, "legacy_manifest_provenance_ambiguous");
    assert.ok(manifest.synthetic_only === undefined || typeof manifest.synthetic_only === "boolean", "legacy_manifest_provenance_ambiguous");
    return manifest.synthetic_only === true ? "synthetic" : "historical-unclassified";
  }
  assert.ok([2, 3].includes(manifest.format), "backup_manifest_format_invalid");
  assert.ok(["synthetic", "production"].includes(manifest.provenance), "backup_manifest_provenance_required");
  assert.equal(manifest.synthetic_only, undefined, "backup_manifest_provenance_ambiguous");
  return manifest.provenance;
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

function restoreSql(directory, synchronized = false, fixtureDiagnostics = false) {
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
    ...(synchronized ? ["--command", "alter default privileges for role postgres in schema public revoke all on tables from public, anon, authenticated, service_role"] : []),
    "--file", path.join(directory, "schema.sql"),
    "--command", "SET session_replication_role = replica",
    "--file", "-",
    "--file", path.join(directory, "history_schema.sql"),
    "--file", path.join(directory, "history_data.sql"),
  ], {
    env: localPsqlEnv(),
    input: compatibleData,
    timeout: 300000,
    errorLabel: fixtureDiagnostics ? undefined : "logical_restore_failed_with_output_suppressed",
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
      account_deletion_profile: await deletionContract(client),
      trigger_contract: triggerContract.rows,
      rls: rls.rows,
      local_roles: localRoles.rows,
    };
  } finally {
    await client.end();
  }
}

function assertRestoreWorkers(evidence) {
  assert.equal(evidence.max_worker_processes, "0", "restore_extension_workers_not_disabled");
  const core = new Set(["autovacuum launcher", "autovacuum worker", "background writer",
    "checkpointer", "client backend", "walwriter"]);
  assert.ok(evidence.backend_types.every((type) => core.has(type)), "unexpected_restore_background_worker");
}

async function verifyRestoreWorkers() {
  const client = new Client({ ...LOCAL_DATABASE, user: "supabase_admin", connectionTimeoutMillis: 10000 });
  await client.connect();
  try {
    const evidence = (await client.query(`select current_setting('max_worker_processes') as max_worker_processes,
      array(select distinct backend_type from pg_stat_activity order by backend_type) as backend_types`)).rows[0];
    assertRestoreWorkers(evidence);
  } finally { await client.end(); }
}

async function suppressRestoreWorkers(workdir) {
  const config = fs.readFileSync(path.join(workdir, "supabase", "config.toml"), "utf8");
  const project = config.match(/^project_id = "([A-Za-z0-9_-]+)"$/mu)?.[1];
  assert.equal(project, path.basename(workdir), "restore_project_identity_mismatch");
  const container = `supabase_db_${project}`;
  const label = run("docker", ["inspect", "--format", '{{index .Config.Labels "com.supabase.cli.project"}}', container],
    { errorLabel: "restore_container_identity_unavailable" }).stdout.trim();
  assert.equal(label, project, "restore_container_ownership_mismatch");
  // Only this newly created disposable database; never the source or host config.
  run("psql", [...localPsqlArgs("supabase_admin"), "--variable", "ON_ERROR_STOP=1",
    "--command", "alter system set max_worker_processes=0"], { env: localPsqlEnv(), errorLabel: "restore_worker_configuration_failed" });
  run("docker", ["restart", container], { errorLabel: "restore_worker_restart_failed" });
  const deadline = Date.now() + 30000;
  let ready = false;
  while (Date.now() < deadline) {
    ready = spawnSync("docker", ["exec", container, "pg_isready", "-h", "127.0.0.1", "-U", "postgres"],
      { stdio: "ignore", timeout: 2000 }).status === 0;
    if (ready) break;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250);
  }
  assert.ok(ready, "restore_worker_restart_not_ready");
  await verifyRestoreWorkers();
}

async function syntheticRestoreWorkerCanary() {
  const client = new Client({ ...LOCAL_DATABASE, user: "supabase_admin" });
  await client.connect();
  let job, request;
  let createdCron = false;
  const schema = `skillmint_worker_probe_${process.pid}`;
  try {
    const before = { catalog: await publicCatalog(client), roles: await roleEvidence(client), counts: await recoveryCounts(client) };
    createdCron = !(await client.query("select exists(select 1 from pg_extension where extname='pg_cron') as present")).rows[0].present;
    if (createdCron) await client.query("create extension pg_cron");
    await client.query(`create schema ${schema}; create table ${schema}.effects(id integer)`);
    job = (await client.query("select cron.schedule($1,'1 second',$2) as id", [schema, `insert into ${schema}.effects values (1)`])).rows[0].id;
    // No real endpoint, credential or external request is used even if this fails.
    request = (await client.query("select net.http_get('http://127.0.0.1:1/skillmint-worker-probe') as id")).rows[0].id;
    await new Promise((resolve) => setTimeout(resolve, 2200));
    await verifyRestoreWorkers();
    assert.equal((await client.query(`select count(*)::text as count from ${schema}.effects`)).rows[0].count, "0", "restore_cron_canary_executed");
    assert.equal((await client.query("select count(*)::text as count from net.http_request_queue where id=$1", [request])).rows[0].count, "1", "restore_http_canary_executed");
    assert.equal((await client.query("select count(*)::text as count from net._http_response where id=$1", [request])).rows[0].count, "0", "restore_http_canary_response_present");
    await client.query("select cron.unschedule($1::bigint)", [job]); job = undefined;
    await client.query("delete from net.http_request_queue where id=$1", [request]); request = undefined;
    await client.query(`drop table ${schema}.effects; drop schema ${schema}`);
    if (createdCron) { await client.query("drop extension pg_cron"); createdCron = false; }
    const after = { catalog: await publicCatalog(client), roles: await roleEvidence(client), counts: await recoveryCounts(client) };
    assert.equal(digest(after), digest(before), "restore_worker_canary_baseline_drift");
    process.stdout.write("SYNTHETIC_RESTORE_WORKER_SUPPRESSION=PASS\n");
  } finally {
    // Any failure aborts the drill and destroys its entire owned local database.
    await client.end();
  }
}

async function restore(directoryArg) {
  if (process.env.SKILLMINT_ALLOW_LOCAL_RECOVERY_RESTORE !== RESTORE_CONFIRMATION) {
    fail(`local_restore_not_authorized:set_SKILLMINT_ALLOW_LOCAL_RECOVERY_RESTORE=${RESTORE_CONFIRMATION}`);
  }
  const directory = ensurePrivateDirectory(directoryArg);
  const manifest = loadManifest(directory);
  syntheticRestoreDiagnostics = manifest.provenance === "synthetic" && manifest.format === 3 && process.env.CI === "1";
  if (manifest.format === 3 && manifest.provenance === "production") revisedCaptureAuthority();
  assertPinnedCli();
  run("psql", ["--version"]);
  if (await isPortOpen(LOCAL_DATABASE.port)) fail("local_postgres_port_54322_already_in_use");

  const workdir = fs.mkdtempSync(path.join(os.tmpdir(), "skillmint-recovery-drill-"));
  let started = false;
  try {
    run("supabase", ["init"], { cwd: workdir });
    started = true; // Also clean this unique disposable project after partial startup failure.
    run("supabase", ["start", "--exclude",
      "edge-runtime,gotrue,imgproxy,kong,logflare,mailpit,postgres-meta,postgrest,realtime,storage-api,studio,supavisor,vector"],
    { cwd: workdir, timeout: 300000 });
    await suppressRestoreWorkers(workdir);
    if (manifest.provenance === "synthetic" && manifest.format === 3) await syntheticRestoreWorkerCanary();
    prepareLocalManagedSchemaCompatibility();
    restoreSql(directory, manifest.format === 3, syntheticRestoreDiagnostics);
    restoreGlobalEventTrigger();
    await verifyRestoreWorkers();
    const restored = await localEvidence();
    if (manifest.format === 3) {
      const client = new Client(LOCAL_DATABASE);
      await client.connect();
      try {
        const localSequences = await sequencePlan(client);
        assert.equal(digest(localSequences), digest(manifest.source.sequences), "restored_sequence_definition_or_snapshot_max_mismatch");
        await client.query("begin");
        try {
          for (const sequence of localSequences) {
            await client.query("select pg_catalog.setval($1::regclass,$2::bigint,$3)", [qualified(sequence.sequence),
              sequence.snapshot_max === "0" ? "1" : sequence.snapshot_max, sequence.snapshot_max !== "0"]);
          }
          await client.query("commit");
        } catch (error) { await client.query("rollback"); throw error; }
        assert.equal(digest(await roleEvidence(client)), digest(manifest.source.provider_roles), "restored_provider_role_baseline_mismatch");
        const catalog = await publicCatalog(client);
        if (manifest.provenance === "synthetic" && digest(catalog) !== digest(manifest.source.public_catalog)) {
          const source = new Map(manifest.source.public_catalog.map((row) => [`${row.kind}:${row.name}`, row.detail]));
          const target = new Map(catalog.map((row) => [`${row.kind}:${row.name}`, row.detail]));
          // Fixture diagnostics contain object names only, never row/config values.
          console.error("SYNTHETIC_CATALOG_DIFF=" + JSON.stringify([...new Set([...source.keys(), ...target.keys()])]
            .filter((key) => source.get(key) !== target.get(key))));
        }
        assert.equal(digest(catalog), digest(manifest.source.public_catalog), "restored_snapshot_public_catalog_mismatch");
        assert.equal(digest(await recoveryCounts(client)), digest(manifest.source.recovery_counts), "restored_snapshot_component_counts_mismatch");
      } finally { await client.end(); }
    }
    assert.deepEqual(restored.migrations, expectedMigrations(), "restored_migration_history_mismatch");
    assertDeletionContract(restored.account_deletion_profile);
    assert.deepEqual(restored.public_tables, EXPECTED_PUBLIC_TABLES, "restored_public_table_catalog_mismatch");
    assert.equal(digest(restored.row_counts), digest(manifest.source.row_counts), "restored_row_count_mismatch");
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
      has_recruiter_maps: recoveryProfile === "post-repair-v15",
      has_candidate_reviews: recoveryProfile === "post-repair-v15",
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
  } finally {
    if (started) {
      const stopped = spawnSync("supabase", ["stop", "--no-backup"], {
        cwd: workdir,
        stdio: "ignore",
        timeout: 120000,
      });
      // Keep recovery metadata for supervised disposition if cleanup fails.
      assert.equal(stopped.status, 0, "isolated_restore_cleanup_failed_workdir_retained");
      const filter = `label=com.supabase.cli.project=${path.basename(workdir)}`;
      const containers = run("docker", ["ps", "--all", "--filter", filter, "--format", "{{.Names}}"],
        { errorLabel: "isolated_restore_cleanup_unverifiable_workdir_retained" }).stdout.trim();
      const volumes = run("docker", ["volume", "ls", "--filter", filter, "--format", "{{.Name}}"],
        { errorLabel: "isolated_restore_cleanup_unverifiable_workdir_retained" }).stdout.trim();
      const networks = run("docker", ["network", "ls", "--filter", filter, "--format", "{{.Name}}"],
        { errorLabel: "isolated_restore_cleanup_unverifiable_workdir_retained" }).stdout.trim();
      assert.ok(!containers && !volumes && !networks, "isolated_restore_resources_remain_workdir_retained");
    }
    fs.rmSync(workdir, { recursive: true, force: true });
  }
  const label = manifest.provenance === "synthetic" ? "SKILLMINT_SYNTHETIC_RECOVERY_DRILL"
    : manifest.provenance === "production" && manifest.format === 3 ? "SKILLMINT_PRODUCTION_RECOVERY_DRILL"
      : "SKILLMINT_HISTORICAL_RECOVERY_DRILL";
  process.stdout.write(`${label}=PASS\nRECOVERY_PROFILE=${recoveryProfile}\nSOURCE_CAPTURED_AT=${manifest.captured_at}\n`);
}

async function selfTest() {
  assertRestoreWorkers({ max_worker_processes: "0", backend_types: ["client backend", "walwriter"] });
  assert.throws(() => assertRestoreWorkers({ max_worker_processes: "8", backend_types: [] }), /workers_not_disabled/u);
  for (const type of ["pg_cron launcher", "pg_net 0.20.3 worker", "parallel worker", "unknown worker"]) {
    assert.throws(() => assertRestoreWorkers({ max_worker_processes: "0", backend_types: [type] }), /unexpected_restore_background_worker/u);
  }
  assert.throws(() => canonicalBuildIdConstraint("CHECK (true)"), /frozen_build_id_constraint_drift/u);
  const now = Date.now();
  const authority = { scope: "synchronized-recovery-only", procedure_sha256: "synthetic-hash",
    operator: "synthetic operator", recovery_owner: "synthetic recovery owner",
    ddl_role_freeze_evidence: "Synthetic independently reviewed evidence reference only",
    start: new Date(now - 60000).toISOString(), end: new Date(now + 149 * 60000).toISOString(),
    retention_deadline: new Date(now + 23 * 3600000).toISOString() };
  validateRevisedAuthority(authority, "synthetic-hash", now);
  for (const [key, value] of [["scope", "old-recovery"], ["procedure_sha256", "expired-hash"],
    ["ddl_role_freeze_evidence", ""], ["operator", ""], ["recovery_owner", ""],
    ["start", new Date(now + 60000).toISOString()], ["end", new Date(now - 60000).toISOString()],
    ["retention_deadline", new Date(now + 25 * 3600000).toISOString()]]) {
    assert.throws(() => validateRevisedAuthority({ ...authority, [key]: value }, "synthetic-hash", now));
  }
  assert.throws(() => validateRevisedAuthority(authority, "synthetic-hash", now + 120 * 60000), /cleanup_reserve/u);
  assert.equal(expectedMigrations("pre-repair-v15").at(-1), "20260912001400");
  assert.equal(expectedMigrations("pre-repair-v15").length, 16);
  assert.equal(expectedMigrations("post-repair-v15").length, 17);
  assert.equal(expectedMigrations("post-repair-v15").at(-1), REPAIR_VERSION);
  assert.throws(() => expectedMigrations("unknown"), /unknown_recovery_profile/u);
  assert.notEqual(expectedDeletionBody("pre-repair-v15"), expectedDeletionBody("post-repair-v15"));
  for (const profile of PROFILE_NAMES) {
    const contract = expectedDeletionContract(profile);
    assertDeletionContract(contract, profile);
    for (const key of ["owner", "configuration", "result_type", "body_sha256", "prosecdef", "anon_execute", "authenticated_execute", "service_role_execute", "public_execute"]) {
      const changed = structuredClone(contract);
      changed[0][key] = typeof changed[0][key] === "boolean" ? !changed[0][key] : "synthetic-drift";
      assert.throws(() => assertDeletionContract(changed, profile), /profile_mismatch/u);
    }
    const otherProfile = PROFILE_NAMES.find((name) => name !== profile);
    assert.throws(() => assertDeletionContract(contract, otherProfile), /profile_mismatch/u);
  }
  const queries = [];
  const fakeClient = { query: async (sql) => {
    queries.push(sql);
    if (/select version/u.test(sql)) return { rows: [] };
    if (/select tablename/u.test(sql)) return { rows: [] };
    if (/select count/u.test(sql)) return { rows: [{ count: "0" }] };
    return { rows: [] };
  } };
  await readSourceEvidence(fakeClient);
  assert.equal(queries[0], "begin isolation level repeatable read read only");
  assert.equal(queries.at(-1), "rollback");
  assert.ok(queries.findIndex((sql) => sql.includes("p.prosrc as body")) > 0);
  assert.ok(queries.findIndex((sql) => sql.includes("p.prosrc as body")) < queries.length - 1);
  const failedQueries = [];
  await assert.rejects(() => readSourceEvidence({ query: async (sql) => {
    failedQueries.push(sql);
    if (sql.includes("select version")) throw new Error("synthetic_source_failure");
    return { rows: [] };
  } }), /synthetic_source_failure/u);
  assert.deepEqual(failedQueries, ["begin isolation level repeatable read read only", "select version::text from supabase_migrations.schema_migrations order by version", "rollback"]);
  const driftQueries = [];
  await readDriftEvidence({ query: async (sql) => { driftQueries.push(sql); return { rows: [] }; } });
  assert.equal(driftQueries[0], "begin isolation level repeatable read read only");
  assert.equal(driftQueries.at(-1), "rollback");
  const failedDriftQueries = [];
  await assert.rejects(() => readDriftEvidence({ query: async (sql) => {
    failedDriftQueries.push(sql);
    if (sql.includes("from pg_catalog.pg_roles")) throw new Error("synthetic_drift_inventory_failure");
    return { rows: [] };
  } }), /synthetic_drift_inventory_failure/u);
  assert.equal(failedDriftQueries[0], "begin isolation level repeatable read read only");
  assert.equal(failedDriftQueries.at(-1), "rollback");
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
    `postgresql://postgres.${EXPECTED_PROJECT_REF}@aws-0-synthetic.pooler.supabase.com:5432/postgres?sslmode=verify-full&sslrootcert=${encodeURIComponent(import.meta.filename)}`,
    "synthetic-password-over-128-bytes-is-transported-separately-".repeat(3),
  );
  assert.equal(new URL(syntheticConnection.connectionString).password, "");
  assert.ok(syntheticConnection.password.length > 128);
  const syntheticTransport = dumpTransport(
    syntheticConnection.connectionString,
    syntheticConnection.password,
  );
  assert.ok(!syntheticTransport.dockerPrefix.join("\0").includes(syntheticConnection.password));
  assert.equal(syntheticTransport.childEnv.PGPASSWORD, syntheticConnection.password);
  assert.equal(syntheticTransport.childEnv.PGSSLMODE, "verify-full");
  assert.equal(syntheticTransport.childEnv.PGSSLROOTCERT, CONTAINER_ROOT_CA);
  assert.equal(syntheticTransport.childEnv.PGSSLMINPROTOCOLVERSION, "TLSv1.2");
  assert.equal(syntheticTransport.childEnv.SKILLMINT_PRODUCTION_DB_PASSWORD, undefined);
  assert.equal(syntheticTransport.generatorEnv.PGPASSWORD, undefined);
  assert.equal(syntheticTransport.generatorEnv.SKILLMINT_PRODUCTION_DB_PASSWORD, undefined);
  assert.ok(Object.keys(syntheticTransport.generatorEnv).every((key) => !key.startsWith("PG")), "ambient_libpq_configuration_must_not_reach_generator");
  assert.throws(
    () => assertProductionConnection(
      `postgresql://postgres.${EXPECTED_PROJECT_REF}@aws-0-synthetic.pooler.supabase.com:5432/postgres?sslmode=require&sslrootcert=${encodeURIComponent(import.meta.filename)}`,
      "synthetic-password",
    ),
    /sslmode_must_be_verify_full/,
  );
  assert.throws(
    () => assertProductionConnection(
      `postgresql://postgres.${EXPECTED_PROJECT_REF}@aws-0-synthetic.pooler.supabase.com:5432/postgres?sslmode=verify-full&sslrootcert=${encodeURIComponent(import.meta.filename)}&sslmode=verify-full`,
      "synthetic-password",
    ),
    /sslmode_must_be_verify_full/,
  );
  const syntheticConfig = postgresClientConfig({
    ...syntheticConnection,
  });
  assert.equal(typeof syntheticConfig.password, "string");
  assert.equal(syntheticConfig.password, syntheticConnection.password);
  assert.equal(syntheticConfig.ssl.rejectUnauthorized, true);
  assert.equal(syntheticConfig.ssl.minVersion, "TLSv1.2");
  const copyFixture = "COPY public.empty_table (id) FROM stdin;\n\\.\n"
    + "COPY public.nonempty_table (id) FROM stdin;\n1\n\\.\n";
  const compatibleFixture = omitEmptyCopyBlocks(copyFixture);
  assert.ok(!compatibleFixture.includes("public.empty_table"));
  assert.ok(compatibleFixture.includes("COPY public.nonempty_table"));
  assert.ok(compatibleFixture.includes("\n1\n\\.\n"));
  const allocatorText = "SELECT pg_catalog.setval('public.fake', 900, true);";
  assert.equal(snapshotSequenceSql(`COPY public.fixture (value) FROM stdin;\n${allocatorText}\n\\.\n`, []),
    `COPY public.fixture (value) FROM stdin;\n${allocatorText}\n\\.\n`, "COPY_payload_must_not_be_rewritten");
  assert.throws(() => snapshotSequenceSql(`${allocatorText}\n`, []), /unreviewed_sequence_set_statement/u);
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
    for (const name of BACKUP_FILES) fs.writeFileSync(path.join(outside, name), "-- synthetic fixture\n", { mode: 0o600 });
    const manifestPath = path.join(outside, "recovery-manifest.json");
    const manifest = {
      format: 2,
      provenance: "synthetic",
      recovery_profile: recoveryProfile,
      project_ref: EXPECTED_PROJECT_REF,
      supabase_cli: EXPECTED_CLI_VERSION,
      source: {
        migrations: expectedMigrations(),
        public_tables: EXPECTED_PUBLIC_TABLES,
        account_deletion_profile: expectedDeletionContract(),
      },
      files: fileEvidence(outside),
    };
    const writeManifest = (value) => fs.writeFileSync(manifestPath, JSON.stringify(value), { mode: 0o600 });
    writeManifest(manifest);
    loadManifest(outside);
    for (const provenance of [undefined, null, "", "historical", true]) {
      writeManifest({ ...manifest, provenance });
      assert.throws(() => loadManifest(outside), /provenance_required/u);
    }
    for (const synthetic_only of [true, false, "true"]) {
      writeManifest({ ...manifest, synthetic_only });
      assert.throws(() => loadManifest(outside), /provenance_ambiguous/u);
    }
    writeManifest({ ...manifest, provenance: "production" });
    assert.equal(loadManifest(outside).provenance, "production");
    const legacy = { ...manifest, format: 1, provenance: undefined, recovery_profile: undefined };
    writeManifest(legacy);
    if (recoveryProfile === "pre-repair-v15") {
      assert.equal(loadManifest(outside).provenance, "historical-unclassified");
    } else {
      assert.throws(() => loadManifest(outside), /explicit_historical_profile/u);
    }
    for (const migrations of [expectedMigrations().slice(0, -1), [...expectedMigrations(), "20261013184117"], [...expectedMigrations(), REPAIR_VERSION]]) {
      writeManifest({ ...manifest, source: { ...manifest.source, migrations } });
      assert.throws(() => loadManifest(outside), /migration_history_mismatch/u);
    }
    writeManifest({ ...manifest, recovery_profile: "unknown" });
    assert.throws(() => loadManifest(outside), /recovery_profile_mismatch/u);
    writeManifest(manifest);
    fs.appendFileSync(path.join(outside, BACKUP_FILES[0]), "-- corruption\n");
    assert.throws(() => loadManifest(outside), /file_integrity_mismatch/u);
  } finally {
    fs.rmSync(outside, { recursive: true, force: true });
  }
  process.stdout.write("PRODUCTION_LOGICAL_RECOVERY_DRILL_SELF_TEST=PASS\n");
}

function waitForPostgres(container) {
  let unixOnlyObserved = false;
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const ready = spawnSync("docker", ["exec", container, "pg_isready", "-h", "127.0.0.1", "-U", "postgres"], {
      stdio: "ignore",
    });
    if (ready.status === 0) return unixOnlyObserved;
    if (!unixOnlyObserved && spawnSync("docker", ["exec", container, "pg_isready", "-U", "postgres"], { stdio: "ignore" }).status === 0) {
      unixOnlyObserved = true;
      run("docker", ["exec", container, "touch", "/tmp/skillmint-init-release"], { errorLabel: "synthetic_init_release_failed" });
    }
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250);
  }
  const logs = spawnSync("docker", ["logs", container], { encoding: "utf8" });
  fail(`synthetic_tls_postgres_not_ready:${String(logs.stderr || logs.stdout).trim().slice(-800)}`);
}

function startSyntheticPostgres(name, fixtureDirectory, network, protocolFlags = []) {
  const startup = [
    "cp /fixture/server.crt /tmp/server.crt",
    "cp /fixture/server.key /tmp/server.key",
    "chown postgres:postgres /tmp/server.crt /tmp/server.key",
    "chmod 600 /tmp/server.key",
    "cp /fixture/hold-init.sh /docker-entrypoint-initdb.d/01-hold.sh",
    "chmod 644 /docker-entrypoint-initdb.d/01-hold.sh",
  ].join(" && ") + " && exec /usr/local/bin/docker-entrypoint.sh postgres"
    + " -c ssl=on -c ssl_cert_file=/tmp/server.crt -c ssl_key_file=/tmp/server.key"
    + protocolFlags.map((flag) => ` -c ${flag}`).join("");
  const result = run("docker", [
    "run", "--detach", "--name", name,
    "--publish", "127.0.0.1::5432",
    "--network", network,
    "--network-alias", "synthetic-hostname-mismatch",
    "--env", "POSTGRES_PASSWORD",
    "--mount", `type=bind,src=${fixtureDirectory},dst=/fixture,readonly`,
    "--entrypoint", "sh", "postgres:17-alpine", "-c", startup,
  ], {
    env: { ...process.env, POSTGRES_PASSWORD: "synthetic-only-password" },
    errorLabel: "synthetic_tls_postgres_start_failed",
  });
  assert.match(result.stdout.trim(), /^[a-f0-9]{64}$/);
  const unixOnlyObserved = waitForPostgres(name);
  assert.ok(unixOnlyObserved, "synthetic_unix_only_initialization_phase_not_observed");
  return "5432";
}

async function snapshotFixtures(config, connectionString, directory, network) {
  const connect = async () => { const c = new Client(config); c.on("error", () => {}); await c.connect(); return c; };
  const writer = await connect();
  const exporter = await connect();
  const imported = await connect();
  let expired;
  try {
    await writer.query(`create schema snapshot_objects; create schema snapshot_empty;
      create type snapshot_objects.fixture_kind as enum ('synthetic');
      create function snapshot_objects.fixture_value() returns integer language sql as 'select 7';
      revoke all on type snapshot_objects.fixture_kind from public;
      revoke all on function snapshot_objects.fixture_value() from public`);
    assert.equal((await writer.query("select count(*)::text as count from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='snapshot_objects'")).rows[0].count, "0");
    const objectsCatalog = await publicCatalog(writer);
    for (const [kind, name] of [["schema", "snapshot_empty"], ["schema", "snapshot_objects"],
      ["type", "snapshot_objects.fixture_kind"], ["function", "snapshot_objects.fixture_value()"]]) {
      const item = objectsCatalog.find((row) => row.kind === kind && row.name === name);
      assert.ok(item, "relationless_schema_catalog_evidence_missing");
      assert.equal(JSON.parse(item.detail)[0], "postgres", "relationless_schema_owner_evidence_missing");
    }
    for (const object of ["schema snapshot_objects", "type snapshot_objects.fixture_kind",
      "function snapshot_objects.fixture_value()"]) {
      const privilege = object.startsWith("function") ? "execute" : "usage";
      await writer.query(`grant ${privilege} on ${object} to public`);
      assert.notEqual(digest(await publicCatalog(writer)), digest(objectsCatalog), "relationless_schema_acl_drift_unobserved");
      await writer.query(`revoke ${privilege} on ${object} from public`);
    }
    await writer.query("create table public.snapshot_fixture(id integer primary key, value text); insert into public.snapshot_fixture values (1,'before'),(2,'before'); create sequence public.fixture_id_seq owned by public.snapshot_fixture.id");
    await synchronizedCapture(exporter, async ({ snapshot, signal, roles, sequences, assertAlive }) => {
      expired = snapshot;
      await writer.query("update public.snapshot_fixture set value='after'"); // Same row count, different contents.
      await writer.query("select setval('public.fixture_id_seq',10000)");
      assert.equal(sequences[0].snapshot_max, "2", "sequence_recovery_must_use_snapshot_rows_not_live_allocator");
      await imported.query("begin isolation level repeatable read read only");
      await imported.query(`set transaction snapshot '${snapshot}'`);
      assert.deepEqual((await imported.query("select value from public.snapshot_fixture order by id")).rows,
        [{ value: "before" }, { value: "before" }]);
      await imported.query("rollback");
      await writer.query("set lock_timeout='100ms'");
      await assert.rejects(() => writer.query("truncate public.snapshot_fixture"), { code: "55P03" });
      await assert.rejects(() => writer.query("alter table public.snapshot_fixture alter column value type varchar(100)"), { code: "55P03" });
      await writer.query("create role snapshot_custom_role");
      assert.notEqual(digest(await roleEvidence(writer)), digest(roles), "role_drift_must_be_observable");
      await writer.query("drop role snapshot_custom_role");
      const catalog = await publicCatalog(exporter);
      await writer.query("grant select(value) on public.snapshot_fixture to public");
      assert.notEqual(digest(await publicCatalog(writer)), digest(catalog), "column_acl_drift_must_be_observable");
      await writer.query("revoke select(value) on public.snapshot_fixture from public");
      await writer.query("create table public.concurrent_ddl(id integer)");
      assert.notEqual(digest(await publicCatalog(writer)), digest(catalog), "ddl_drift_must_be_observable");
      await writer.query("drop table public.concurrent_ddl");
      await secureDumpFile(connectionString, config.password, path.join(directory, "snapshot.sql"),
        ["--schema", "public", "--data-only", "--use-copy"], { network, snapshot, sequences, signal, syntheticDiagnostics: true });
      const sql = fs.readFileSync(path.join(directory, "snapshot.sql"), "utf8");
      assert.ok(sql.includes("1\tbefore") && sql.includes("2\tbefore") && !sql.includes("\tafter"), "actual_pg_dump_did_not_import_snapshot");
      assert.ok(!sql.includes("pg_catalog.setval("), "live_sequence_allocator_must_not_enter_dump");
      await secureDumpFile(connectionString, config.password, path.join(directory, "objects.sql"),
        ["--schema", "snapshot_objects"], { network, snapshot, signal, syntheticDiagnostics: true });
      const objectsSql = fs.readFileSync(path.join(directory, "objects.sql"), "utf8");
      const restoredDatabase = `snapshot_restore_fixture_${process.pid}`;
      await writer.query(`create database ${restoredDatabase}`);
      try {
        const host = new URL(connectionString).hostname;
        run("docker", ["exec", "--interactive", host, "psql", "-U", "postgres", "-d", restoredDatabase,
          "-v", "ON_ERROR_STOP=1"], { input: "create table public.snapshot_fixture(id integer primary key,value text);\n"
            + "create sequence public.fixture_id_seq owned by public.snapshot_fixture.id;\n" + sql + "\n" + objectsSql,
          errorLabel: "synthetic_nonempty_snapshot_restore_failed" });
        const recovered = new Client({ ...config, database: restoredDatabase });
        await recovered.connect();
        try {
          assert.deepEqual((await recovered.query("select value from public.snapshot_fixture order by id")).rows,
            [{ value: "before" }, { value: "before" }], "restored_snapshot_values_changed");
          await recovered.query("select setval('public.fixture_id_seq',$1::bigint,true)", [sequences[0].snapshot_max]);
          assert.equal((await recovered.query("select nextval('public.fixture_id_seq')::text as next")).rows[0].next, "3");
          assert.equal((await recovered.query("select snapshot_objects.fixture_value() as value")).rows[0].value, 7);
          assert.deepEqual((await publicCatalog(recovered)).filter((row) => row.name.startsWith("snapshot_objects")),
            objectsCatalog.filter((row) => row.name.startsWith("snapshot_objects")), "relationless_schema_restore_catalog_mismatch");
        } finally { await recovered.end(); }
      } finally { await writer.query(`drop database ${restoredDatabase}`); }
      await assertAlive();
    });
    await assert.rejects(() => secureDumpFile(connectionString, config.password, path.join(directory, "expired.sql"),
      ["--schema", "public"], { network, snapshot: expired }), /secure_pg_dump_subprocess_failed/u);
    assert.ok(!fs.existsSync(path.join(directory, "expired.sql")), "partial_expired_dump_retained");
    assert.throws(() => snapshotArgument("bad; command"), /snapshot_id_invalid/u);
    await writer.query("create sequence public.unsupported_sequence");
    await writer.query("select nextval('public.unsupported_sequence')");
    await assert.rejects(() => synchronizedCapture(exporter, () => assert.fail("sequence capture must not run")), /unowned_sequence_unsupported/u);
    await writer.query("drop sequence public.unsupported_sequence");
    const largeObject = (await writer.query("select pg_catalog.lo_create(0) as oid")).rows[0].oid;
    await assert.rejects(() => synchronizedCapture(exporter, () => assert.fail("large object capture must not run")), /large_objects_unsupported/u);
    await writer.query("select pg_catalog.lo_unlink($1)", [largeObject]);
    await writer.query("create sequence public.unsupported_sequence increment 2 owned by public.snapshot_fixture.id");
    await assert.rejects(() => synchronizedCapture(exporter, () => assert.fail("unsafe allocator capture must not run")), /sequence_allocator_unsupported/u);
    await writer.query("drop sequence public.unsupported_sequence");
    await writer.query("create role snapshot_custom_role");
    await assert.rejects(() => synchronizedCapture(exporter, () => assert.fail("custom role capture must not run")), /custom_roles_unsupported/u);
    await writer.query("drop role snapshot_custom_role");
    await writer.query("create role supabase_backdoor");
    await assert.rejects(() => synchronizedCapture(exporter, () => assert.fail("prefixed custom role capture must not run")), /custom_roles_unsupported/u);
    await writer.query("drop role supabase_backdoor");
    await assert.rejects(() => synchronizedCapture(exporter, async ({ assertAlive }) => {
      await new Promise((resolve) => setTimeout(resolve, 50));
      await assertAlive();
    }, { timeoutMs: 20 }), /exporter_lost_or_deadline/u);
    await assert.rejects(() => synchronizedCapture(exporter, async ({ snapshot, signal, sequences }) => {
      await secureDumpFile(connectionString, config.password, path.join(directory, "cancelled.sql"),
        ["--schema", "public", "--data-only", "--use-copy"], { network, snapshot, signal, sequences });
    }, { timeoutMs: 20 }), /secure_pg_dump_subprocess_failed|exporter_lost_or_deadline/u);
    assert.ok(!fs.existsSync(path.join(directory, "cancelled.sql")), "cancelled_component_retained");
    const interrupted = await connect();
    await assert.rejects(() => synchronizedCapture(interrupted, async ({ signal, assertAlive }) => {
      await interrupted.end();
      assert.ok(signal.aborted);
      await assertAlive();
    }), /exporter_lost_or_deadline/u);
    await assert.rejects(() => synchronizedCapture(exporter, async () => { throw new Error("synthetic_incomplete_capture"); }), /synthetic_incomplete_capture/u);
    assert.equal((await exporter.query("show transaction_read_only")).rows[0].transaction_read_only, "off", "failed_capture_transaction_not_closed");
    process.stdout.write("SYNCHRONIZED_RECOVERY_CONCURRENCY_FIXTURES=PASS\n");
  } finally {
    await imported.end(); await exporter.end();
    await writer.query("drop table if exists public.snapshot_fixture; drop role if exists snapshot_custom_role; drop sequence if exists public.unsupported_sequence; drop schema if exists snapshot_objects cascade; drop schema if exists snapshot_empty");
    await writer.end();
  }
}

async function transportTest() {
  assertPinnedCli();
  run("docker", ["version"], { errorLabel: "docker_unavailable" });
  const fixtureDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "skillmint-tls-transport-"));
  fs.chmodSync(fixtureDirectory, 0o700);
  const strongContainer = `skillmint-tls-strong-${process.pid}-${Date.now()}`;
  const weakContainer = `skillmint-tls-weak-${process.pid}-${Date.now()}`;
  const network = `skillmint-tls-network-${process.pid}-${Date.now()}`;
  try {
    // Reproduce the image's temporary Unix-only init server, which fooled the
    // old pg_isready-without-host probe. TCP readiness must remain false here.
    fs.writeFileSync(path.join(fixtureDirectory, "hold-init.sh"),
      "while [ ! -f /tmp/skillmint-init-release ]; do sleep 0.1; done\n", { mode: 0o644 });
    fs.chmodSync(path.join(fixtureDirectory, "hold-init.sh"), 0o644); // Public synthetic coordination only; never a key/credential.
    run("openssl", [
      "req", "-x509", "-newkey", "rsa:2048", "-nodes",
      "-keyout", path.join(fixtureDirectory, "ca.key"),
      "-out", path.join(fixtureDirectory, "ca.crt"),
      "-subj", "/CN=SkillMint synthetic transport CA", "-days", "1",
    ], { errorLabel: "synthetic_ca_generation_failed" });
    run("openssl", [
      "req", "-newkey", "rsa:2048", "-nodes",
      "-keyout", path.join(fixtureDirectory, "server.key"),
      "-out", path.join(fixtureDirectory, "server.csr"),
      "-subj", "/CN=host.docker.internal",
    ], { errorLabel: "synthetic_server_key_generation_failed" });
    fs.writeFileSync(
      path.join(fixtureDirectory, "server.ext"),
      `subjectAltName=DNS:${strongContainer},DNS:${weakContainer},DNS:localhost,IP:127.0.0.1\nextendedKeyUsage=serverAuth\n`,
      { mode: 0o600 },
    );
    run("openssl", [
      "x509", "-req", "-in", path.join(fixtureDirectory, "server.csr"),
      "-CA", path.join(fixtureDirectory, "ca.crt"),
      "-CAkey", path.join(fixtureDirectory, "ca.key"), "-CAcreateserial",
      "-out", path.join(fixtureDirectory, "server.crt"),
      "-days", "1", "-extfile", path.join(fixtureDirectory, "server.ext"),
    ], { errorLabel: "synthetic_server_certificate_signing_failed" });
    run("openssl", [
      "req", "-x509", "-newkey", "rsa:2048", "-nodes",
      "-keyout", path.join(fixtureDirectory, "wrong-ca.key"),
      "-out", path.join(fixtureDirectory, "wrong-ca.crt"),
      "-subj", "/CN=Wrong synthetic CA", "-days", "1",
    ], { errorLabel: "synthetic_wrong_ca_generation_failed" });

    run("docker", ["network", "create", network], {
      errorLabel: "synthetic_tls_network_creation_failed",
    });
    const strongPort = startSyntheticPostgres(strongContainer, fixtureDirectory, network);
    const connection = (host, port, ca) =>
      `postgresql://postgres@${host}:${port}/postgres?sslmode=verify-full&sslrootcert=${encodeURIComponent(ca)}`;
    const strongUrl = connection(strongContainer, strongPort, path.join(fixtureDirectory, "ca.crt"));
    await secureDumpFile(strongUrl, "synthetic-only-password", path.join(fixtureDirectory, "valid.sql"), ["--schema", "public"], { network, syntheticDiagnostics: true });
    assert.ok(fs.statSync(path.join(fixtureDirectory, "valid.sql")).size > 0, "valid_tls_dump_empty");
    const port = JSON.parse(run("docker", ["inspect", strongContainer]).stdout)[0].NetworkSettings.Ports["5432/tcp"][0].HostPort;
    await snapshotFixtures({ host: "127.0.0.1", port: Number(port), user: "postgres", database: "postgres",
      password: "synthetic-only-password", ssl: { ca: fs.readFileSync(path.join(fixtureDirectory, "ca.crt"), "utf8"),
        rejectUnauthorized: true, minVersion: "TLSv1.2" } }, strongUrl, fixtureDirectory, network);
    await assert.rejects(
      () => secureDumpFile(
        connection(strongContainer, strongPort, path.join(fixtureDirectory, "wrong-ca.crt")),
        "synthetic-only-password",
        path.join(fixtureDirectory, "wrong-ca.sql"),
        ["--schema", "public"],
        { network },
      ),
      /secure_pg_dump_subprocess_failed/,
    );
    await assert.rejects(
      () => secureDumpFile(
        connection("synthetic-hostname-mismatch", strongPort, path.join(fixtureDirectory, "ca.crt")),
        "synthetic-only-password",
        path.join(fixtureDirectory, "wrong-host.sql"),
        ["--schema", "public"],
        { network },
      ),
      /secure_pg_dump_subprocess_failed/,
    );

    const weakPort = startSyntheticPostgres(weakContainer, fixtureDirectory, network, [
      "ssl_min_protocol_version=TLSv1", "ssl_max_protocol_version=TLSv1.1",
    ]);
    await assert.rejects(
      () => secureDumpFile(
        connection(weakContainer, weakPort, path.join(fixtureDirectory, "ca.crt")),
        "synthetic-only-password",
        path.join(fixtureDirectory, "weak-tls.sql"),
        ["--schema", "public"],
        { network },
      ),
      /secure_pg_dump_subprocess_failed/,
    );
    process.stdout.write("PRODUCTION_LOGICAL_RECOVERY_TRANSPORT_TEST=PASS\n");
  } finally {
    spawnSync("docker", ["rm", "--force", strongContainer, weakContainer], { stdio: "ignore" });
    spawnSync("docker", ["network", "rm", network], { stdio: "ignore" });
    fs.rmSync(fixtureDirectory, { recursive: true, force: true });
  }
}

async function main() {
  const args = process.argv.slice(2);
  const profileIndex = args.indexOf("--recovery-profile");
  if (profileIndex >= 0) {
    recoveryProfile = args[profileIndex + 1];
    args.splice(profileIndex, 2);
  }
  expectedMigrations();
  const [mode, directory] = args;
  assert.ok(args.length <= 2, "unexpected_recovery_arguments");
  if (mode === "--self-test") return selfTest();
  if (mode === "--prepare-synthetic-source") {
    assert.equal(process.env.SKILLMINT_ALLOW_LOCAL_DB_RESET, "YES_RESET_LOCAL_SKILLMINT_DB", "synthetic_source_guard_required");
    const evidence = await localEvidence();
    assert.deepEqual(evidence.migrations, expectedMigrations());
    assertDeletionContract(evidence.account_deletion_profile);
    assert.ok(Object.values(evidence.row_counts).every((count) => count === "0"), "synthetic_source_requires_empty_tables");
    assert.equal(evidence.function_contract.length, 0, "synthetic_source_function_already_exists");
    prepareLocalManagedSchemaCompatibility();
    run("psql", [...localPsqlArgs("supabase_admin"), "--single-transaction", "--variable", "ON_ERROR_STOP=1", "--command", `
      create function public.rls_auto_enable() returns event_trigger
      language plpgsql security definer set search_path = pg_catalog as $fixture$
      declare command record;
      begin
        for command in select * from pg_catalog.pg_event_trigger_ddl_commands() loop
          if command.schema_name = 'public' and command.object_type = 'table' then
            execute pg_catalog.format('alter table %s enable row level security', command.object_identity);
          end if;
        end loop;
      end;
      $fixture$;
      alter function public.rls_auto_enable() owner to postgres;
      revoke all on function public.rls_auto_enable() from public, anon, authenticated, service_role;
      alter role postgres superuser;
      create event trigger ensure_rls on ddl_command_end
        when tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
        execute function public.rls_auto_enable();
      alter event trigger ensure_rls owner to postgres;
      alter role postgres nosuperuser;
    `], { env: localPsqlEnv() });
    process.stdout.write("SYNTHETIC_RECOVERY_SOURCE=PASS\n");
    return;
  }
  if (mode === "--synthetic-export" && directory) {
    assert.equal(process.env.SKILLMINT_ALLOW_LOCAL_DB_RESET, "YES_RESET_LOCAL_SKILLMINT_DB", "synthetic_export_guard_required");
    assertPinnedCli();
    const evidence = await localEvidence();
    assert.deepEqual(evidence.migrations, expectedMigrations());
    assertDeletionContract(evidence.account_deletion_profile);
    assert.ok(Object.values(evidence.row_counts).every((count) => count === "0"), "synthetic_export_requires_empty_application_and_auth_tables");
    const target = ensurePrivateDirectory(directory, { create: true });
    assert.equal(fs.readdirSync(target).length, 0, "synthetic_export_directory_must_start_empty");
    const components = [
      ["roles.sql", ["--role-only"]],
      ["schema.sql", []],
      ["data.sql", ["--data-only", "--use-copy", "-x", "storage.buckets_vectors", "-x", "storage.vector_indexes"]],
      ["history_schema.sql", ["--schema", "supabase_migrations"]],
      ["history_data.sql", ["--data-only", "--use-copy", "--schema", "supabase_migrations"]],
    ];
    for (const [name, flags] of components) {
      run("supabase", ["db", "dump", "--local", ...flags, "--file", path.join(target, name)]);
      fs.chmodSync(path.join(target, name), 0o600);
    }
    fs.writeFileSync(path.join(target, "recovery-manifest.json"), `${JSON.stringify({
      format: 2, recovery_profile: recoveryProfile, provenance: "synthetic",
      project_ref: EXPECTED_PROJECT_REF, supabase_cli: EXPECTED_CLI_VERSION,
      captured_at: new Date().toISOString(), source: evidence, files: fileEvidence(target),
    }, null, 2)}\n`, { mode: 0o600 });
    loadManifest(target);
    process.stdout.write("SYNTHETIC_RECOVERY_EXPORT=PASS\n");
    return;
  }
  if (mode === "--synchronized-synthetic-export" && directory) {
    assert.equal(process.env.SKILLMINT_ALLOW_LOCAL_DB_RESET, "YES_RESET_LOCAL_SKILLMINT_DB", "synthetic_export_guard_required");
    assertPinnedCli();
    const evidence = await localEvidence();
    assertExpectedSource(evidence);
    assert.ok(Object.values(evidence.row_counts).every((count) => count === "0"), "synthetic_export_requires_empty_application_and_auth_tables");
    const target = ensurePrivateDirectory(directory, { create: true });
    assert.equal(fs.readdirSync(target).length, 0, "synthetic_export_directory_must_start_empty");
    const root = process.env.SKILLMINT_SYNTHETIC_ROOT_CA;
    assert.ok(root && path.isAbsolute(root) && fs.lstatSync(root).isFile(), "synthetic_root_ca_required");
    const connection = { connectionString: `postgresql://postgres@127.0.0.1:54322/postgres?sslmode=verify-full&sslrootcert=${encodeURIComponent(root)}`,
      password: LOCAL_DATABASE.password };
    const config = postgresClientConfig(connection);
    const client = new Client(config);
    client.on("error", () => {});
    await client.connect();
    let source;
    try { source = await dump(client, connection, target, { syntheticLocal: true }); } finally { await client.end(); }
    fs.writeFileSync(path.join(target, "recovery-manifest.json"), `${JSON.stringify({
      format: 3, consistency: "exported-snapshot-v1-bounded-database", recovery_profile: recoveryProfile,
      provenance: "synthetic", project_ref: EXPECTED_PROJECT_REF, supabase_cli: EXPECTED_CLI_VERSION,
      captured_at: new Date().toISOString(), source, files: fileEvidence(target),
    }, null, 2)}\n`, { mode: 0o600 });
    loadManifest(target);
    process.stdout.write("SYNCHRONIZED_SYNTHETIC_RECOVERY_EXPORT=PASS\n");
    return;
  }
  if (mode === "--verify-local-profile") {
    const client = new Client(LOCAL_DATABASE);
    await client.connect();
    try {
      assertExpectedSource(await readSourceEvidence(client));
    } finally {
      await client.end();
    }
    const evidence = await localEvidence();
    assert.deepEqual(evidence.migrations, expectedMigrations(), "local_recovery_profile_history_mismatch");
    assertDeletionContract(evidence.account_deletion_profile);
    assert.ok(evidence.rls.every((row) => row.relrowsecurity), "local_profile_rls_missing");
    process.stdout.write(`LOCAL_RECOVERY_PROFILE=${recoveryProfile}:PASS\n`);
    return;
  }
  if (mode === "--transport-test") return transportTest();
  if (mode === "--capture" && directory) return capture(directory);
  if (mode === "--restore" && directory) return restore(directory);
  fail(
    "usage: node scripts/production-logical-recovery-drill.mjs --self-test | --transport-test | --verify-local-profile | --prepare-synthetic-source | --synthetic-export /absolute/private/dir | --synchronized-synthetic-export /absolute/private/dir | --capture /absolute/private/dir | --restore /absolute/private/dir [--recovery-profile post-repair-v15|pre-repair-v15]",
  );
}

main().catch((error) => {
  if (process.argv.includes("--capture") || (process.argv.includes("--restore") && !syntheticRestoreDiagnostics)) {
    const code = error instanceof assert.AssertionError ? error.message.split("\n")[0] : "";
    console.error(/^[a-z][a-z0-9_]+$/u.test(code) ? code : "RECOVERY_OPERATION_FAILED_PRIVATE_OUTPUT_SUPPRESSED");
    process.exitCode = 1;
    return;
  }
  console.error(redact(
    error instanceof Error ? error.message : error,
    [process.env.SKILLMINT_PRODUCTION_DB_PASSWORD],
  ));
  process.exitCode = 1;
});
