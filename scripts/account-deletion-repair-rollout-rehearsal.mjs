import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { spawnSync } from "node:child_process";

import pg from "pg";

const { Client } = pg;

const EXPECTED_CLI_VERSION = "2.109.1";
const BASE_VERSION = "20260912001400";
const REPAIR_VERSION = "20261210171711";
const EXCLUDED_V16_VERSION = "20261013184117";
const REPAIR_FILENAME =
  "20261210171711_restore_v11_account_deletion_cleanup.sql";
const EXPECTED_REPAIR_HASH =
  "ca0343893b9999bac1fec4386682e10d7afdc2dee2561fd510705e5ee3218b74";
const LOCAL_RESET_CONFIRMATION = "YES_RESET_LOCAL_SKILLMINT_DB";
const ROOT = path.resolve(import.meta.dirname, "..");
const MANIFEST_PATH = path.join(ROOT, "supabase/migrations/manifest.json");
const CONFIG_PATH = path.join(ROOT, "supabase/config.toml");
const LOCAL_DATABASE = Object.freeze({
  host: "127.0.0.1",
  port: 54322,
  database: "postgres",
  user: "postgres",
  password: "postgres",
});

function sha256(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

function readManifest() {
  return JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
}

function rolloutEntries() {
  const manifest = readManifest();
  const applied = manifest.ordered_migrations.filter(
    (entry) =>
      entry.version !== REPAIR_VERSION &&
      entry.rollout_classification ===
        "existing_production_migration_history_verified",
  );
  const repair = manifest.ordered_migrations.find(
    (entry) => entry.version === REPAIR_VERSION,
  );
  const v16 = manifest.ordered_migrations.find(
    (entry) => entry.version === EXCLUDED_V16_VERSION,
  );

  assert.equal(applied.length, 16, "expected exact V1-V15 Production history");
  assert.equal(applied.at(-1)?.version, BASE_VERSION, "Production base version drifted");
  assert.equal(repair?.sha256, EXPECTED_REPAIR_HASH, "repair manifest hash drifted");
  assert.equal(
    repair?.rollout_classification,
    "existing_production_migration_history_verified",
    "repair classification drifted",
  );
  assert.equal(
    v16?.rollout_classification,
    "pending_proof_brief_share_expiry",
    "V16 classification drifted",
  );
  assert.deepEqual(
    manifest.generated_for.production.pending_execution,
    [EXCLUDED_V16_VERSION],
    "repository pending order drifted",
  );

  return { applied, repair, v16 };
}

function assertArtifact(entry) {
  const migrationPath = path.join(ROOT, entry.migration_path);
  const sourcePath = path.join(ROOT, entry.source_path);
  assert.equal(sha256(migrationPath), entry.sha256, `${entry.version} migration hash drifted`);
  assert.equal(sha256(sourcePath), entry.sha256, `${entry.version} source hash drifted`);
  assert.equal(
    Buffer.compare(fs.readFileSync(migrationPath), fs.readFileSync(sourcePath)),
    0,
    `${entry.version} source and migration differ`,
  );
}

function assertRepairIndependence(repair) {
  const sql = fs.readFileSync(path.join(ROOT, repair.migration_path), "utf8");
  for (const required of [
    "candidate_job_lifecycle",
    "recruiter_role_evidence_maps",
    "candidate_evidence_reviews",
  ]) {
    assert.match(sql, new RegExp(`public\\.${required}`, "u"));
  }
  for (const v16OnlyContract of [
    "selected_share_created_at",
    "share_created_at >",
    "interval '14 days'",
  ]) {
    assert.ok(
      !sql.includes(v16OnlyContract),
      `repair unexpectedly depends on V16 contract ${v16OnlyContract}`,
    );
  }
}

function assertOutsideRepository(candidate) {
  const resolved = path.resolve(candidate);
  assert.ok(path.isAbsolute(candidate), "workdir path must be absolute");
  const relative = path.relative(ROOT, resolved);
  assert.ok(
    relative.startsWith("..") || path.isAbsolute(relative),
    "workdir must be outside the repository",
  );
  let existingAncestor = path.dirname(resolved);
  while (!fs.existsSync(existingAncestor)) {
    const parent = path.dirname(existingAncestor);
    if (parent === existingAncestor) break;
    existingAncestor = parent;
  }
  const worktreeProbe = spawnSync(
    "git",
    ["-C", existingAncestor, "rev-parse", "--show-toplevel"],
    { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
  );
  assert.notEqual(
    worktreeProbe.status,
    0,
    "workdir must not be created inside any Git worktree",
  );
  return resolved;
}

function currentHead() {
  const result = spawnSync("git", ["rev-parse", "HEAD"], {
    cwd: ROOT,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  assert.equal(result.status, 0, "could not resolve repository HEAD");
  return result.stdout.trim();
}

function prepareWorkdir(outputPath) {
  const output = assertOutsideRepository(outputPath);
  assert.ok(!fs.existsSync(output), "workdir must not already exist");
  fs.mkdirSync(path.join(output, "supabase/migrations"), {
    recursive: true,
    mode: 0o700,
  });

  const { applied, repair, v16 } = rolloutEntries();
  const included = [...applied, repair];
  for (const entry of included) {
    assertArtifact(entry);
    const source = path.join(ROOT, entry.migration_path);
    const destination = path.join(output, "supabase/migrations", path.basename(source));
    fs.copyFileSync(source, destination);
    fs.chmodSync(destination, 0o600);
  }
  assertArtifact(v16);
  assertRepairIndependence(repair);

  const copiedConfig = path.join(output, "supabase/config.toml");
  fs.copyFileSync(CONFIG_PATH, copiedConfig);
  fs.chmodSync(copiedConfig, 0o600);

  const operatorManifest = {
    format: 1,
    repository_head: currentHead(),
    supabase_cli: EXPECTED_CLI_VERSION,
    production_base_version: BASE_VERSION,
    applied_versions: applied.map((entry) => entry.version),
    pending_versions: [REPAIR_VERSION],
    excluded_versions: [EXCLUDED_V16_VERSION],
    include_roles: false,
    include_seed: false,
    includes_environment_files: false,
    includes_credentials: false,
    migrations: included.map((entry) => ({
      version: entry.version,
      filename: path.basename(entry.migration_path),
      sha256: entry.sha256,
    })),
  };
  const operatorManifestPath = path.join(output, "operator-manifest.json");
  fs.writeFileSync(
    operatorManifestPath,
    `${JSON.stringify(operatorManifest, null, 2)}\n`,
    { mode: 0o600, flag: "wx" },
  );

  assertPreparedWorkdir(output, operatorManifest);
  return { output, operatorManifest };
}

function walkFiles(root, relative = "") {
  const directory = path.join(root, relative);
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const child = path.join(relative, entry.name);
    return entry.isDirectory() ? walkFiles(root, child) : [child];
  });
}

function assertPreparedWorkdir(output, operatorManifest) {
  const expectedFiles = [
    "operator-manifest.json",
    "supabase/config.toml",
    ...operatorManifest.migrations.map((entry) =>
      path.join("supabase/migrations", entry.filename)),
  ].sort();
  assert.deepEqual(walkFiles(output).sort(), expectedFiles, "workdir file inventory drifted");
  assert.ok(
    !expectedFiles.some((name) => /(?:^|\/)\.env(?:\.|$)|roles\.sql$|seed\.sql$/u.test(name)),
    "workdir contains an environment, roles, or seed file",
  );
  assert.ok(
    !expectedFiles.some((name) => name.includes(EXCLUDED_V16_VERSION)),
    "workdir contains unauthorized V16",
  );
  assert.deepEqual(operatorManifest.pending_versions, [REPAIR_VERSION]);
  const copiedRepair = path.join(output, "supabase/migrations", REPAIR_FILENAME);
  assert.equal(sha256(copiedRepair), EXPECTED_REPAIR_HASH, "copied repair hash drifted");
}

function sanitizedEnvironment() {
  const environment = { ...process.env };
  for (const name of [
    "DATABASE_URL",
    "PGPASSWORD",
    "SKILLMINT_PRODUCTION_DATABASE_URL",
    "SKILLMINT_PRODUCTION_DB_URL",
    "SUPABASE_ACCESS_TOKEN",
    "SUPABASE_DB_PASSWORD",
    "SUPABASE_YES",
  ]) {
    delete environment[name];
  }
  return environment;
}

function runPinnedCli(args) {
  const result = spawnSync("supabase", args, {
    cwd: ROOT,
    encoding: "utf8",
    env: sanitizedEnvironment(),
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 120000,
  });
  if (result.error) throw result.error;
  assert.equal(
    result.status,
    0,
    `supabase command failed: ${(result.stderr || result.stdout).slice(0, 1200)}`,
  );
  return `${result.stdout}\n${result.stderr}`.trim();
}

function assertPinnedCli() {
  assert.equal(runPinnedCli(["--version"]), EXPECTED_CLI_VERSION);
}

async function assertLocalProductionBase() {
  assert.equal(
    process.env.SKILLMINT_ALLOW_LOCAL_DB_RESET,
    LOCAL_RESET_CONFIRMATION,
    "local rehearsal requires the explicit local-reset guard",
  );
  const { applied } = rolloutEntries();
  const client = new Client({ ...LOCAL_DATABASE, connectionTimeoutMillis: 10000 });
  await client.connect();
  try {
    const history = await client.query(
      "select version::text from supabase_migrations.schema_migrations order by version",
    );
    assert.deepEqual(
      history.rows.map((row) => row.version),
      applied.map((entry) => entry.version),
      "isolated target is not exact Production history through V15",
    );
    const contract = await client.query(`
      select
        p.prosecdef as security_definer,
        p.proconfig as configuration,
        pg_catalog.strpos(pg_catalog.pg_get_functiondef(p.oid), 'candidate_job_lifecycle') > 0 as has_v14,
        pg_catalog.strpos(pg_catalog.pg_get_functiondef(p.oid), 'recruiter_role_evidence_maps') > 0 as has_recruiter_maps,
        pg_catalog.strpos(pg_catalog.pg_get_functiondef(p.oid), 'candidate_evidence_reviews') > 0 as has_candidate_reviews
      from pg_catalog.pg_proc p
      join pg_catalog.pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public'
        and p.proname = 'prepare_account_deletion'
        and pg_catalog.pg_get_function_identity_arguments(p.oid) = 'target_user_id uuid'
    `);
    assert.deepEqual(contract.rows, [{
      security_definer: true,
      configuration: ["search_path=pg_catalog"],
      has_v14: true,
      has_recruiter_maps: false,
      has_candidate_reviews: false,
    }]);
  } finally {
    await client.end();
  }
}

async function localDryRun() {
  assertPinnedCli();
  await assertLocalProductionBase();
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), "skillmint-issue195-rollout-"));
  const workdir = path.join(parent, "workdir");
  try {
    prepareWorkdir(workdir);
    const output = runPinnedCli([
      "db",
      "push",
      "--dry-run",
      "--local",
      "--workdir",
      workdir,
    ]);
    const listedMigrations = [...output.matchAll(/\b(\d{14}_[A-Za-z0-9_.-]+\.sql)\b/gu)]
      .map((match) => match[1]);
    assert.deepEqual(
      [...new Set(listedMigrations)],
      [REPAIR_FILENAME],
      `dry run did not list exactly ${REPAIR_FILENAME}`,
    );
    assert.ok(!output.includes(EXCLUDED_V16_VERSION), "dry run listed unauthorized V16");
    assert.doesNotMatch(output, /(?:roles\.sql|seed\.sql|\.env(?:\.|\b))/iu);
    process.stdout.write(`${output}\n`);
    process.stdout.write("ISSUE_195_DISPOSABLE_WORKDIR_DRY_RUN=PASS\n");
  } finally {
    fs.rmSync(parent, { recursive: true, force: true });
  }
}

function selfTest() {
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), "skillmint-issue195-self-test-"));
  const workdir = path.join(parent, "workdir");
  try {
    const { operatorManifest } = prepareWorkdir(workdir);
    assert.deepEqual(operatorManifest.pending_versions, [REPAIR_VERSION]);
    assert.deepEqual(operatorManifest.excluded_versions, [EXCLUDED_V16_VERSION]);
    process.stdout.write("ISSUE_195_DISPOSABLE_WORKDIR_SELF_TEST=PASS\n");
  } finally {
    fs.rmSync(parent, { recursive: true, force: true });
  }
}

async function main() {
  const [mode, output] = process.argv.slice(2);
  if (!mode || mode === "--self-test") return selfTest();
  if (mode === "--local-dry-run") return localDryRun();
  if (mode === "--prepare" && output) {
    const prepared = prepareWorkdir(output);
    process.stdout.write(`ISSUE_195_DISPOSABLE_WORKDIR_PREPARED=${prepared.output}\n`);
    return;
  }
  throw new Error(
    "usage: node scripts/account-deletion-repair-rollout-rehearsal.mjs --self-test | --local-dry-run | --prepare /absolute/nonexistent/path",
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
