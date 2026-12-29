import assert from "node:assert/strict";
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";

import pg from "pg";

const { Client } = pg;
const connection = {
  host: "127.0.0.1",
  port: 54322,
  database: "postgres",
  user: "postgres",
  password: "postgres",
};
const migration = readFileSync(
  resolve(
    import.meta.dirname,
    "../supabase/migrations/20261013184117_proof_brief_share_expiry.sql",
  ),
  "utf8",
);
const db = new Client(connection);
const root = resolve(import.meta.dirname, "..");
const v16Version = "20261013184117";
const repairVersion = "20261210171711";
const v16Filename = "20261013184117_proof_brief_share_expiry.sql";
const hashes = {
  [v16Version]: "99166341fa448a69fdc4a13e03610a724e38eaeb3313e089828e5487d3a39d12",
  [repairVersion]: "ca0343893b9999bac1fec4386682e10d7afdc2dee2561fd510705e5ee3218b74",
};

function executionMode(args, env = process.env) {
  if (args.length === 1 && args[0] === "--self-test") return "self-test";
  if (args.length === 2 && args[0] === "--prepare-v16" && isAbsolute(args[1])) return "prepare";
  assert.ok(args.length === 0 || (args.length === 1 && args[0] === "--post-repair-rollout"), "invalid_execution_arguments");
  assert.equal(env.SKILLMINT_ALLOW_LOCAL_DB_RESET, "YES_RESET_LOCAL_SKILLMINT_DB", "local_reset_guard_required");
  return args.length === 0 ? "replay" : "post-repair";
}

function executionSelfTest() {
  const allowed = { SKILLMINT_ALLOW_LOCAL_DB_RESET: "YES_RESET_LOCAL_SKILLMINT_DB" };
  for (const args of [[], ["--post-repair-rollout"]]) {
    assert.throws(() => executionMode(args, {}), /local_reset_guard_required/u);
    assert.throws(() => executionMode(args, { SKILLMINT_ALLOW_LOCAL_DB_RESET: "yes" }), /local_reset_guard_required/u);
    assert.ok(["replay", "post-repair"].includes(executionMode(args, allowed)));
  }
  for (const args of [["--unknown"], ["--post-repair-rollout", "extra"], ["--prepare-v16"], ["--prepare-v16", "relative"], ["--self-test", "extra"]]) {
    assert.throws(() => executionMode(args, allowed), /invalid_execution_arguments/u);
  }
  assert.equal(executionMode(["--prepare-v16", "/synthetic/operator"], {}), "prepare");
  const env = { ...process.env };
  delete env.SKILLMINT_ALLOW_LOCAL_DB_RESET;
  for (const [args, error] of [
    [["--post-repair-rollout"], "local_reset_guard_required"],
    [["--post-repair-rollout", "extra"], "invalid_execution_arguments"],
  ]) {
    const result = spawnSync(process.execPath, [import.meta.filename, ...args], { env, encoding: "utf8", timeout: 10000 });
    assert.equal(result.status, 1);
    assert.ok(result.stderr.includes(error), "execution_must_reject_before_database_connection");
    assert.ok(!result.stderr.includes("ECONNREFUSED"));
  }
  console.log("V16_EXECUTION_GUARD_SELF_TEST=PASS");
}

function cli(args, { allowFailure = false, cwd = root } = {}) {
  const env = { ...process.env };
  for (const key of ["DATABASE_URL", "PGPASSWORD", "SUPABASE_ACCESS_TOKEN", "SUPABASE_DB_PASSWORD", "SUPABASE_YES", "SKILLMINT_PRODUCTION_DB_URL", "SKILLMINT_PRODUCTION_DB_PASSWORD"]) delete env[key];
  const result = spawnSync("supabase", args, { cwd, env, encoding: "utf8", input: "y\n", timeout: 180000 });
  if (!allowFailure) assert.equal(result.status, 0, result.stderr || result.error?.message);
  return { status: result.status, output: `${result.stdout ?? ""}\n${result.stderr ?? ""}` };
}

function prepareV16Workdir(output) {
  assert.ok(isAbsolute(output), "operator_workdir_must_be_absolute");
  assert.ok(relative(root, output).startsWith(".."), "operator_workdir_must_be_outside_repository");
  assert.ok(!existsSync(output), "operator_workdir_must_not_exist");
  let ancestor = dirname(output);
  while (!existsSync(ancestor)) ancestor = dirname(ancestor);
  assert.notEqual(spawnSync("git", ["-C", ancestor, "rev-parse", "--show-toplevel"], { stdio: "ignore" }).status, 0, "operator_workdir_must_be_outside_every_worktree");
  const manifest = JSON.parse(readFileSync(join(root, "supabase/migrations/manifest.json"), "utf8"));
  assert.deepEqual(manifest.generated_for.production.pending_execution, [v16Version]);
  const applied = manifest.ordered_migrations.filter((entry) => entry.rollout_classification === "existing_production_migration_history_verified");
  assert.equal(applied.length, 17);
  assert.equal(applied.at(-1).version, repairVersion);
  mkdirSync(join(output, "supabase/migrations"), { recursive: true, mode: 0o700 });
  chmodSync(output, 0o700);
  for (const entry of manifest.ordered_migrations) {
    for (const file of [entry.source_path, entry.migration_path]) {
      const digest = createHash("sha256").update(readFileSync(join(root, file))).digest("hex");
      assert.equal(digest, entry.sha256, `migration_hash_drift:${entry.version}`);
      if (hashes[entry.version]) assert.equal(digest, hashes[entry.version]);
    }
    const target = join(output, entry.migration_path);
    copyFileSync(join(root, entry.migration_path), target);
    chmodSync(target, 0o600);
  }
  copyFileSync(join(root, "supabase/config.toml"), join(output, "supabase/config.toml"));
  chmodSync(join(output, "supabase/config.toml"), 0o600);
  writeFileSync(join(output, "operator-manifest.json"), `${JSON.stringify({
    format: 1, supabase_cli: "2.109.1", applied_versions: applied.map((entry) => entry.version),
    pending_versions: [v16Version], include_all_required: true,
    include_roles: false, include_seed: false, includes_credentials: false,
    migrations: manifest.ordered_migrations,
  }, null, 2)}\n`, { mode: 0o600 });
  assert.deepEqual(readdirSync(output).sort(), ["operator-manifest.json", "supabase"]);
  assert.deepEqual(readdirSync(join(output, "supabase")).sort(), ["config.toml", "migrations"]);
  assert.equal(readdirSync(join(output, "supabase/migrations")).length, 18);
  return applied.map((entry) => entry.version);
}

async function postRepairRollout() {
  assert.equal(cli(["--version"]).output.trim(), "2.109.1");
  const parent = mkdtempSync(join(tmpdir(), "skillmint-v16-rehearsal-"));
  try {
    const workdir = join(parent, "operator");
    const applied = prepareV16Workdir(workdir);
    const history = await db.query("select version from supabase_migrations.schema_migrations order by version");
    assert.deepEqual(history.rows.map((row) => row.version), applied, "post_repair_history_required");
    const deletionBefore = await db.query("select pg_catalog.pg_get_functiondef('public.prepare_account_deletion(uuid)'::regprocedure) as definition");
    assert.match(deletionBefore.rows[0].definition, /delete from public\.recruiter_role_evidence_maps/u);
    const ordinary = cli(["db", "push", "--dry-run", "--local", "--workdir", workdir], { allowFailure: true });
    assert.notEqual(ordinary.status, 0, "ordinary_push_must_reject_earlier_missing_v16");
    assert.match(ordinary.output, /include-all/iu);
    const dry = cli(["db", "push", "--dry-run", "--include-all", "--local", "--workdir", workdir]);
    assert.deepEqual([...new Set([...dry.output.matchAll(/\b(\d{14}_[A-Za-z0-9_.-]+\.sql)\b/gu)].map((m) => m[1]))], [v16Filename]);
    console.log("PASS post-repair V16 dry run lists exactly V16 and ordinary push fails closed");
    const push = cli(["db", "push", "--include-all", "--local", "--workdir", workdir]);
    assert.match(push.output, /Finished supabase db push/u);
    const after = await db.query("select version from supabase_migrations.schema_migrations order by version");
    assert.deepEqual(after.rows.map((row) => row.version), [...applied, v16Version].sort());
    const deletionAfter = await db.query("select pg_catalog.pg_get_functiondef('public.prepare_account_deletion(uuid)'::regprocedure) as definition");
    assert.deepEqual(deletionAfter.rows, deletionBefore.rows, "V16_changed_repaired_deletion_contract");
    console.log("PASS V16 applied locally after the repair; exact 18 versions and repaired deletion preserved");
  } finally {
    rmSync(parent, { recursive: true, force: true });
  }
}

let connected = false;
try {
  const mode = executionMode(process.argv.slice(2));
  if (mode === "self-test") {
    executionSelfTest();
    process.exit(0);
  }
  if (mode === "prepare") {
    prepareV16Workdir(process.argv[3]);
    console.log("V16_OPERATOR_WORKDIR_PREPARED=PASS");
    process.exit(0);
  }
  await db.connect();
  connected = true;
  if (mode === "post-repair") await postRepairRollout();
  await db.query(migration);
  const afterFirstReplay = await functionContract();
  await db.query(migration);
  const afterSecondReplay = await functionContract();
  assert.deepEqual(afterSecondReplay, afterFirstReplay);
  console.log("PASS V16 migration replays idempotently with an unchanged function and ACL contract");

  await db.query("begin");
  await db.query(
    "comment on function public.get_shared_proof_brief(text) is 'synthetic rollback probe'",
  );
  await db.query(
    "revoke execute on function public.get_shared_proof_brief(text) from anon",
  );
  await db.query("rollback");
  const afterRollback = await functionContract();
  assert.deepEqual(afterRollback, afterSecondReplay);
  console.log("PASS function-only recovery rollback restores the exact V16 definition, comment, and ACL contract");
} catch (error) {
  if (connected) {
    try { await db.query("rollback"); } catch {}
  }
  console.error("FAIL V16 migration replay/recovery integration");
  console.error(error instanceof Error ? error.message : "Unknown database failure");
  process.exitCode = 1;
} finally {
  if (connected) await db.end();
}

async function functionContract() {
  const result = await db.query(`
    select
      p.oid::regprocedure::text as signature,
      pg_catalog.pg_get_userbyid(p.proowner) as owner,
      p.prosecdef as security_definer,
      p.provolatile as volatility,
      p.proconfig as config,
      pg_catalog.obj_description(p.oid, 'pg_proc') as comment,
      pg_catalog.has_function_privilege('anon', p.oid, 'EXECUTE') as anon_execute,
      pg_catalog.has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_execute,
      pg_catalog.has_function_privilege('service_role', p.oid, 'EXECUTE') as service_role_execute,
      exists (select 1 from pg_catalog.aclexplode(coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
              where a.grantee = 0 and a.privilege_type = 'EXECUTE') as public_execute,
      pg_catalog.pg_get_functiondef(p.oid) as definition
    from pg_catalog.pg_proc p
    join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('get_shared_proof_brief', 'submit_candidate_evidence_review')
    order by p.proname
  `);
  assert.equal(result.rows.length, 2);
  for (const row of result.rows) {
    assert.equal(row.owner, "postgres");
    assert.equal(row.security_definer, true);
    assert.deepEqual(row.config, ["search_path=pg_catalog"]);
    assert.equal(row.public_execute, false);
    const lookup = row.signature.startsWith("get_shared_proof_brief(");
    assert.equal(row.anon_execute, lookup);
    assert.equal(row.authenticated_execute, lookup);
    assert.equal(row.service_role_execute, !lookup);
  }
  return result.rows;
}
