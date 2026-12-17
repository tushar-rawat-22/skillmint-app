import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const version = "20261210171711";
const sourcePath = "supabase/schema_v14_1_account_deletion_recruiter_cleanup.sql";
const migrationPath =
  "supabase/migrations/20261210171711_restore_v11_account_deletion_cleanup.sql";
const expectedHash =
  "ca0343893b9999bac1fec4386682e10d7afdc2dee2561fd510705e5ee3218b74";

function bytes(path) {
  return readFileSync(resolve(root, path));
}

function text(path) {
  return readFileSync(resolve(root, path), "utf8");
}

const source = bytes(sourcePath);
const migration = bytes(migrationPath);
const sql = migration.toString("utf8");
const manifest = JSON.parse(text("supabase/migrations/manifest.json"));

assert.equal(Buffer.compare(source, migration), 0, "source and migration differ");
assert.equal(createHash("sha256").update(migration).digest("hex"), expectedHash);

assert.deepEqual(
  manifest.ordered_migrations.find((entry) => entry.version === version),
  {
    version,
    source_path: sourcePath,
    migration_path: migrationPath,
    sha256: expectedHash,
    rollout_classification: "pending_account_deletion_recruiter_cleanup",
  },
);
assert.deepEqual(
  manifest.generated_for.production.pending_execution,
  ["20261013184117", version],
  "pending migrations must remain in timestamp order",
);
assert.ok(
  manifest.generated_for.empty_isolated_project.apply_in_order.indexOf(version) >
    manifest.generated_for.empty_isolated_project.apply_in_order.indexOf(
      "20261013184117",
    ),
  "forward repair must follow the earlier pending V16 artifact",
);

assert.match(
  sql,
  /create or replace function public\.prepare_account_deletion\(target_user_id uuid\)/iu,
);
assert.match(
  sql,
  /returns table \(\s*profiles_deleted integer,\s*resume_analyses_deleted integer,\s*job_matches_deleted integer,\s*career_snapshots_deleted integer,\s*beta_feedback_deleted integer,\s*active_resume_selections_deleted integer,\s*verified_absent boolean\s*\)/iu,
  "frozen return signature changed",
);
assert.match(sql, /security definer\s+set search_path = pg_catalog/iu);
assert.match(
  sql,
  /alter function public\.prepare_account_deletion\(uuid\) owner to postgres;/iu,
);
assert.match(
  sql,
  /revoke all on function public\.prepare_account_deletion\(uuid\)\s+from public, anon, authenticated, service_role;/iu,
);
assert.match(
  sql,
  /grant execute on function public\.prepare_account_deletion\(uuid\)\s+to service_role;/iu,
);
assert.doesNotMatch(
  sql,
  /grant execute on function public\.prepare_account_deletion\(uuid\)\s+to (?:public|anon|authenticated)/iu,
);
assert.doesNotMatch(sql, /\b(?:create|alter|drop)\s+table\b/iu);
assert.doesNotMatch(sql, /\bexecute\s+(?:format|['"])/iu);

for (const table of [
  "candidate_job_lifecycle",
  "recruiter_role_evidence_maps",
  "candidate_evidence_reviews",
]) {
  assert.match(
    sql,
    new RegExp(
      `delete from public\\.${table} where user_id = target_user_id;`,
      "iu",
    ),
  );
  assert.match(
    sql,
    new RegExp(
      `union all select 1 from public\\.${table} where user_id = target_user_id`,
      "iu",
    ),
  );
}

const v11 = bytes(
  "supabase/migrations/20260823001100_schema_v11_recruiter_evidence_review.sql",
);
const v14 = bytes(
  "supabase/migrations/20260912001400_schema_v14_candidate_job_lifecycle.sql",
);
assert.equal(
  createHash("sha256").update(v11).digest("hex"),
  "007c6076a68de87bc96f6e85b886d93add5458dbfdc96da8210c22081ecd8cee",
  "historical V11 changed",
);
assert.equal(
  createHash("sha256").update(v14).digest("hex"),
  "fef568bee5dfcd8e5a8a361c8da726026ed7c95c2ad9778fca7746530e3c650b",
  "historical V14 changed",
);

const docs = `${text("docs/ACCOUNT_DELETION.md")}\n${text("docs/PROJECT_STATUS.md")}`;
for (const required of [
  version,
  expectedHash,
  "Issue #195",
  "founder approval",
  "V16",
  "Production migration remains unapplied",
  "disposable workdir",
  "db push --dry-run --linked --workdir <disposable-workdir>",
  "must list exactly `20261210171711_restore_v11_account_deletion_cleanup.sql`",
  "these instructions do not authorize running it",
]) {
  assert.ok(docs.includes(required), `documentation is missing ${required}`);
}

console.log("PASS account-deletion recruiter-cleanup static fixtures");
