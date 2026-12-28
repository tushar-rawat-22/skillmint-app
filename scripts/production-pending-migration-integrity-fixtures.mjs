import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import "./production-local-migration-rehearsal-fixtures.mjs";

const root = resolve(import.meta.dirname, "..");

function bytes(path) {
  return readFileSync(resolve(root, path));
}

function text(path) {
  return readFileSync(resolve(root, path), "utf8");
}

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

const manifest = JSON.parse(text("supabase/migrations/manifest.json"));
const applied = [
  {
    version: "20260823001000",
    source_path: "supabase/schema_v10_two_sided_beta_foundation.sql",
    migration_path: "supabase/migrations/20260823001000_schema_v10_two_sided_beta_foundation.sql",
    sha256: "2b4f6dc8fc29e3a85439f90e854d48da60f295c4c3250be716c45a3ed0fd948a",
    rollout_classification: "existing_production_migration_history_verified",
  },
  {
    version: "20260823001100",
    source_path: "supabase/schema_v11_recruiter_evidence_review.sql",
    migration_path: "supabase/migrations/20260823001100_schema_v11_recruiter_evidence_review.sql",
    sha256: "007c6076a68de87bc96f6e85b886d93add5458dbfdc96da8210c22081ecd8cee",
    rollout_classification: "existing_production_migration_history_verified",
  },
  {
    version: "20260829001200",
    source_path: "supabase/schema_v12_account_persona_authority.sql",
    migration_path: "supabase/migrations/20260829001200_schema_v12_account_persona_authority.sql",
    sha256: "2d9947abe9c4d4d2e5128998844c84a746041968b92c60cbcf6f1e4019c23507",
    rollout_classification: "existing_production_migration_history_verified",
  },
  {
    version: "20260911001300",
    source_path: "supabase/schema_v13_access_requests.sql",
    migration_path: "supabase/migrations/20260911001300_schema_v13_access_requests.sql",
    sha256: "c35d9925a8861da4f20e1edd52d7b05e29d86dd924b73a32675d506555b87c19",
    rollout_classification: "existing_production_migration_history_verified",
  },
  {
    version: "20260911001350",
    source_path: "supabase/schema_v15_oauth_deletion_reauthentication.sql",
    migration_path: "supabase/migrations/20260911001350_schema_v15_oauth_deletion_reauthentication.sql",
    sha256: "91c7b92691cdce10c315566ce44f0547fccd7ec674c992ac36d3c7989c69b562",
    rollout_classification: "existing_production_migration_history_verified",
  },
  {
    version: "20260912001400",
    source_path: "supabase/schema_v14_candidate_job_lifecycle.sql",
    migration_path: "supabase/migrations/20260912001400_schema_v14_candidate_job_lifecycle.sql",
    sha256: "fef568bee5dfcd8e5a8a361c8da726026ed7c95c2ad9778fca7746530e3c650b",
    rollout_classification: "existing_production_migration_history_verified",
  },
  {
    version: "20261210171711",
    source_path: "supabase/schema_v14_1_account_deletion_recruiter_cleanup.sql",
    migration_path: "supabase/migrations/20261210171711_restore_v11_account_deletion_cleanup.sql",
    sha256: "ca0343893b9999bac1fec4386682e10d7afdc2dee2561fd510705e5ee3218b74",
    rollout_classification: "existing_production_migration_history_verified",
  },
];
const pending = [
  {
    version: "20261013184117",
    source_path: "supabase/schema_v16_proof_brief_share_expiry.sql",
    migration_path: "supabase/migrations/20261013184117_proof_brief_share_expiry.sql",
    sha256: "99166341fa448a69fdc4a13e03610a724e38eaeb3313e089828e5487d3a39d12",
    rollout_classification: "pending_proof_brief_share_expiry",
  },
];

for (const contract of applied) {
  const manifestEntry = manifest.ordered_migrations.find((entry) => entry.version === contract.version);
  assert.deepEqual(manifestEntry, contract, `${contract.version} manifest contract changed`);
  assert.equal(Buffer.compare(bytes(contract.source_path), bytes(contract.migration_path)), 0, `${contract.version} source and migration differ`);
  assert.equal(sha256(bytes(contract.migration_path)), contract.sha256, `${contract.version} migration hash changed`);
  assert.ok(!manifest.generated_for.production.pending_execution.includes(contract.version), `${contract.version} must not remain pending after Production migration-history verification`);
}

const v10Sql = text(applied[0].migration_path);
assert.match(v10Sql, /grant select on table public\.account_personas to authenticated;/i, "authenticated users must retain owner-scoped persona read access");
assert.match(v10Sql, /grant select, insert, update, delete on table public\.account_personas to service_role;/i, "server-owned persona assignment path is missing");
assert.doesNotMatch(v10Sql, /grant\s+[^;]*\b(?:insert|update|delete)\b[^;]*\bon\s+table\s+public\.account_personas\b[^;]*\bto\s+authenticated\b/i, "authenticated browser sessions must not receive direct persona write grants");
assert.doesNotMatch(v10Sql, /create policy\s+"[^"]+"\s+on\s+public\.account_personas\s+for\s+(?:insert|update|delete)\s+to\s+authenticated/i, "authenticated browser sessions must not receive persona write policies");

for (const contract of pending) {
  const pendingEntry = manifest.ordered_migrations.find((entry) => entry.version === contract.version);
  assert.deepEqual(pendingEntry, contract, `${contract.version} pending manifest contract changed`);
  assert.equal(Buffer.compare(bytes(contract.source_path), bytes(contract.migration_path)), 0, `${contract.version} source and migration differ`);
  assert.equal(sha256(bytes(contract.migration_path)), contract.sha256, `${contract.version} migration hash changed`);
}
assert.deepEqual(manifest.generated_for.production.pending_execution, pending.map((entry) => entry.version), "Production pending migration order changed");

const v14Sql = text(applied[5].migration_path);
assert.match(v14Sql, /grant select on table public\.candidate_job_lifecycle to authenticated;/i, "candidate lifecycle owner reads must remain explicit");
assert.match(v14Sql, /grant select, insert, update, delete on table public\.candidate_job_lifecycle to service_role;/i, "trusted server lifecycle mutation authority is missing");
assert.doesNotMatch(v14Sql, /grant\s+[^;]*\b(?:insert|update|delete)\b[^;]*\bon\s+table\s+public\.candidate_job_lifecycle\b[^;]*\bto\s+authenticated\b/i, "authenticated browser sessions must not receive lifecycle write grants");
assert.doesNotMatch(v14Sql, /create policy\s+"[^"]+"\s+on\s+public\.candidate_job_lifecycle\s+for\s+(?:insert|update|delete)\s+to\s+authenticated/i, "authenticated browser sessions must not receive latent lifecycle write policies");

const v15Sql = text(applied[4].migration_path);
assert.match(v15Sql, /force row level security/i, "OAuth deletion intent table must force RLS");
assert.match(v15Sql, /revoke all on table public\.oauth_deletion_reauth_intents from public, anon, authenticated/i, "OAuth deletion intents must remain server-only");
assert.match(v15Sql, /grant execute on function public\.consume_oauth_deletion_reauth_intent[^;]+to service_role/i, "OAuth proof consumption must remain service-role-only");

const v16Sql = text(pending[0].migration_path);
assert.match(v16Sql, /share_created_at\s*> pg_catalog\.statement_timestamp\(\) - interval '14 days'/i, "public Proof Brief lookup must enforce the finite share lifetime");
assert.match(v16Sql, /selected_share_created_at[\s\S]*<= pg_catalog\.clock_timestamp\(\) - interval '14 days'/i, "review submission must recheck wall-clock expiry inside the transaction");
assert.match(v16Sql, /for update of proof_briefs/i, "review submission must retain the Proof Brief row lock");

const deletionRepairSql = text(applied[6].migration_path);
assert.match(deletionRepairSql, /delete from public\.recruiter_role_evidence_maps where user_id = target_user_id;/i, "deletion repair must restore recruiter-map cleanup");
assert.match(deletionRepairSql, /delete from public\.candidate_evidence_reviews where user_id = target_user_id;/i, "deletion repair must restore candidate-review cleanup");
assert.match(deletionRepairSql, /grant execute on function public\.prepare_account_deletion\(uuid\)[^;]+to service_role/i, "deletion repair must remain service-role-only");

console.log(`PASS production migration integrity fixtures (${applied.length} applied, ${pending.length} pending)`);
