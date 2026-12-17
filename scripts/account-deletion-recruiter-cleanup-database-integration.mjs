import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import pg from "pg";

const { Client } = pg;
const connection = Object.freeze({
  host: "127.0.0.1",
  port: 54322,
  database: "postgres",
  user: "postgres",
  password: "postgres",
});

const root = resolve(import.meta.dirname, "..");
const v14Path = resolve(
  root,
  "supabase/migrations/20260912001400_schema_v14_candidate_job_lifecycle.sql",
);
const repairPath = resolve(
  root,
  "supabase/migrations/20261210171711_restore_v11_account_deletion_cleanup.sql",
);

const ids = Object.freeze({
  candidateA: "51111111-1111-4111-8111-111111111111",
  recruiterA: "52222222-2222-4222-8222-222222222222",
  candidateB: "53333333-3333-4333-8333-333333333333",
  recruiterB: "54444444-4444-4444-8444-444444444444",
  recruiterRace: "55555555-5555-4555-8555-555555555555",
  recruiterBlocked: "56666666-6666-4666-8666-666666666666",
  sourceA: "57777777-7777-4777-8777-777777777777",
  sourceB: "58888888-8888-4888-8888-888888888888",
  briefA: "59999999-9999-4999-8999-999999999999",
  briefB: "5aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  mapA: "5bbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  mapB: "5ccccccc-cccc-4ccc-8ccc-cccccccccccc",
  mapRace: "5ddddddd-dddd-4ddd-8ddd-dddddddddddd",
  mapBlocked: "5eeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
  reviewA: "5fffffff-ffff-4fff-8fff-ffffffffffff",
  reviewB: "60000000-0000-4000-8000-000000000000",
});

const allUsers = [
  ids.candidateA,
  ids.recruiterA,
  ids.candidateB,
  ids.recruiterB,
  ids.recruiterRace,
  ids.recruiterBlocked,
];

const jobDescription =
  "Build accessible TypeScript interfaces and test delivery outcomes with a product team. Review ownership, validation, performance, and collaboration evidence.";

const evidenceMap = JSON.stringify({
  schemaVersion: 1,
  roleTitle: "Frontend engineer",
  summary: "Inspect evidence without scoring or hiring predictions.",
  categories: [],
});

let checks = 0;

function pass(message) {
  checks += 1;
  console.log(`PASS ${message}`);
}

const db = new Client(connection);

try {
  await db.connect();
  await cleanup();

  await installV14Function();
  await seedIsolationFixture();
  await reproduceV14Regression();

  const repairSql = readFileSync(repairPath, "utf8");
  await db.query(repairSql);
  await verifyCatalogContract();
  await verifyPartialFailureRecoveryAndRetry();
  await verifyCandidateAndAccountBIsolation();
  await verifyVerifiedAbsentFailsClosed();
  await verifyConcurrentConvergence();

  await db.query(repairSql);
  await verifyCatalogContract();
  pass("forward repair is replay-safe in the isolated database");

  console.log(
    `PASS ${checks} V14 account-deletion recruiter-cleanup database checks`,
  );
} catch (error) {
  console.error("FAIL V14 account-deletion recruiter-cleanup database integration");
  console.error(error instanceof Error ? error.message : "Unknown database failure");
  process.exitCode = 1;
} finally {
  try {
    await cleanup();
  } catch {
    // The isolated local database is reset by the migration-rehearsal workflow.
  }
  await db.end();
}

async function installV14Function() {
  const v14 = readFileSync(v14Path, "utf8");
  const start = v14.indexOf(
    "create or replace function public.prepare_account_deletion(target_user_id uuid)",
  );
  const end = v14.indexOf("\ncommit;", start);
  assert.ok(start >= 0 && end > start, "V14 deletion function could not be isolated");
  await db.query(v14.slice(start, end));
}

async function reproduceV14Regression() {
  const definition = await functionDefinition();
  assert.doesNotMatch(definition, /recruiter_role_evidence_maps/iu);
  assert.doesNotMatch(definition, /candidate_evidence_reviews/iu);

  const result = await prepare(ids.recruiterA);
  assert.equal(result.verified_absent, true);
  assert.equal(await countOwned("recruiter_role_evidence_maps", ids.recruiterA), 1);
  assert.deepEqual(
    await reviewReference(ids.reviewA),
    { user_id: ids.candidateA, role_map_id: ids.mapA },
  );
  assert.equal(await authUserExists(ids.recruiterA), true);
  pass(
    "V14 reproduces false verified_absent while Auth-stage failure leaves the recruiter row",
  );
}

async function verifyCatalogContract() {
  const result = await db.query(`
    select
      owner_role.rolname as owner,
      function_row.prosecdef as security_definer,
      function_row.proconfig as configuration,
      pg_catalog.pg_get_function_result(function_row.oid) as result_type,
      pg_catalog.has_function_privilege('anon', function_row.oid, 'EXECUTE') as anon_execute,
      pg_catalog.has_function_privilege('authenticated', function_row.oid, 'EXECUTE') as authenticated_execute,
      pg_catalog.has_function_privilege('service_role', function_row.oid, 'EXECUTE') as service_role_execute
    from pg_catalog.pg_proc function_row
    join pg_catalog.pg_namespace namespace_row
      on namespace_row.oid = function_row.pronamespace
    join pg_catalog.pg_roles owner_role
      on owner_role.oid = function_row.proowner
    where namespace_row.nspname = 'public'
      and function_row.proname = 'prepare_account_deletion'
      and pg_catalog.pg_get_function_identity_arguments(function_row.oid) = 'target_user_id uuid'
  `);
  assert.deepEqual(result.rows, [
    {
      owner: "postgres",
      security_definer: true,
      configuration: ["search_path=pg_catalog"],
      result_type:
        "TABLE(profiles_deleted integer, resume_analyses_deleted integer, job_matches_deleted integer, career_snapshots_deleted integer, beta_feedback_deleted integer, active_resume_selections_deleted integer, verified_absent boolean)",
      anon_execute: false,
      authenticated_execute: false,
      service_role_execute: true,
    },
  ]);

  const definition = await functionDefinition();
  for (const table of [
    "recruiter_role_evidence_maps",
    "candidate_evidence_reviews",
  ]) {
    assert.match(
      definition,
      new RegExp(
        `delete from public\\.${table} where user_id = target_user_id`,
        "iu",
      ),
    );
    assert.match(
      definition,
      new RegExp(
        `union all[\\s\\S]*select 1[\\s\\S]*from public\\.${table}[\\s\\S]*where user_id = target_user_id`,
        "iu",
      ),
    );
  }
  pass("function signature, owner, safe search path, ACLs, cleanup, and verification are preserved");
}

async function verifyPartialFailureRecoveryAndRetry() {
  const recovered = await prepare(ids.recruiterA);
  assert.equal(recovered.verified_absent, true);
  assert.equal(await countOwned("recruiter_role_evidence_maps", ids.recruiterA), 0);
  assert.deepEqual(
    await reviewReference(ids.reviewA),
    { user_id: ids.candidateA, role_map_id: null },
  );
  assert.equal(await authUserExists(ids.recruiterA), true);
  pass("repair converges after a V14 partial preparation without deleting Auth identity");

  const retried = await prepare(ids.recruiterA);
  assert.equal(retried.verified_absent, true);
  for (const [key, value] of Object.entries(retried)) {
    if (key !== "verified_absent") assert.equal(value, 0, `${key} did not converge to zero`);
  }
  assert.equal(await countOwned("recruiter_role_evidence_maps", ids.recruiterB), 1);
  assert.deepEqual(
    await reviewReference(ids.reviewB),
    { user_id: ids.candidateB, role_map_id: ids.mapB },
  );
  pass("database-preparation retry is idempotent and preserves Account B");
}

async function verifyCandidateAndAccountBIsolation() {
  const result = await prepare(ids.candidateA);
  assert.equal(result.verified_absent, true);
  assert.equal(await countOwned("candidate_evidence_reviews", ids.candidateA), 0);
  assert.equal(await countOwned("recruiter_role_evidence_maps", ids.recruiterB), 1);
  assert.deepEqual(
    await reviewReference(ids.reviewB),
    { user_id: ids.candidateB, role_map_id: ids.mapB },
  );
  assert.equal(await authUserExists(ids.candidateA), true);
  pass("Candidate cleanup removes candidate-owned feedback without crossing recruiter or Account B ownership");
}

async function verifyVerifiedAbsentFailsClosed() {
  await seedUser(ids.recruiterBlocked, "RECRUITER", "blocked-recruiter@example.test");
  await seedRoleMap(ids.mapBlocked, ids.recruiterBlocked, "Blocked recruiter role");

  await db.query("begin");
  try {
    await db.query(`
      create function public.skillmint_test_keep_recruiter_map()
      returns trigger
      language plpgsql
      set search_path = pg_catalog
      as $$ begin return null; end $$;
      create trigger skillmint_test_keep_recruiter_map
      before delete on public.recruiter_role_evidence_maps
      for each row
      when (old.user_id = '${ids.recruiterBlocked}'::uuid)
      execute function public.skillmint_test_keep_recruiter_map();
    `);
    await expectCode("P0001", () => prepare(ids.recruiterBlocked));
    pass("verified_absent rejects a suppressed recruiter-row deletion");
  } finally {
    await db.query("rollback");
  }

  assert.equal(await countOwned("recruiter_role_evidence_maps", ids.recruiterBlocked), 1);
  assert.equal(await authUserExists(ids.recruiterBlocked), true);
}

async function verifyConcurrentConvergence() {
  await seedUser(ids.recruiterRace, "RECRUITER", "race-recruiter@example.test");
  await seedRoleMap(ids.mapRace, ids.recruiterRace, "Concurrent recruiter role");

  const first = new Client(connection);
  const second = new Client(connection);
  await first.connect();
  await second.connect();
  try {
    const results = await Promise.all([
      first.query("select * from public.prepare_account_deletion($1)", [ids.recruiterRace]),
      second.query("select * from public.prepare_account_deletion($1)", [ids.recruiterRace]),
    ]);
    assert.equal(results[0].rows[0].verified_absent, true);
    assert.equal(results[1].rows[0].verified_absent, true);
  } finally {
    await first.end();
    await second.end();
  }
  assert.equal(await countOwned("recruiter_role_evidence_maps", ids.recruiterRace), 0);
  assert.equal(await authUserExists(ids.recruiterRace), true);
  pass("concurrent database preparation converges without deleting the Auth identity");
}

async function seedIsolationFixture() {
  await seedUser(ids.candidateA, "CANDIDATE", "candidate-a@example.test");
  await seedUser(ids.recruiterA, "RECRUITER", "recruiter-a@example.test");
  await seedUser(ids.candidateB, "CANDIDATE", "candidate-b@example.test");
  await seedUser(ids.recruiterB, "RECRUITER", "recruiter-b@example.test");
  await seedProofBrief(ids.candidateA, ids.sourceA, ids.briefA);
  await seedProofBrief(ids.candidateB, ids.sourceB, ids.briefB);
  await seedRoleMap(ids.mapA, ids.recruiterA, "Account A recruiter role");
  await seedRoleMap(ids.mapB, ids.recruiterB, "Account B recruiter role");
  await seedReview(ids.reviewA, ids.candidateA, ids.briefA, ids.mapA);
  await seedReview(ids.reviewB, ids.candidateB, ids.briefB, ids.mapB);
}

async function seedUser(id, persona, email) {
  await db.query(
    `insert into auth.users(
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, created_at, updated_at
    ) values (
      '00000000-0000-0000-0000-000000000000', $1,
      'authenticated', 'authenticated', $2, '', now(), now(), now()
    )`,
    [id, email],
  );
  await db.query(
    "insert into public.account_personas(user_id, persona) values ($1, $2)",
    [id, persona],
  );
}

async function seedProofBrief(userId, sourceId, briefId) {
  await db.query(
    `insert into public.resume_analyses(
      id, user_id, file_name, file_type, extracted_text, parsed_profile, user_profile
    ) values ($1, $2, 'synthetic.txt', 'text/plain', 'Synthetic', '{}', '{}')`,
    [sourceId, userId],
  );
  await db.query(
    `insert into public.proof_briefs(
      id, user_id, source_resume_analysis_id, brief_payload, visibility
    ) values ($1, $2, $3, '{"schemaVersion":1}', 'PRIVATE')`,
    [briefId, userId, sourceId],
  );
}

async function seedRoleMap(id, userId, roleTitle) {
  await db.query(
    `insert into public.recruiter_role_evidence_maps(
      id, user_id, role_title, job_description, evidence_map
    ) values ($1, $2, $3, $4, $5::jsonb)`,
    [id, userId, roleTitle, jobDescription, evidenceMap],
  );
}

async function seedReview(id, userId, briefId, roleMapId) {
  await db.query(
    `insert into public.candidate_evidence_reviews(
      id, user_id, proof_brief_id, role_map_id, role_title,
      question_category, question_text, feedback_category,
      review_ease, review_time_signal, note
    ) values (
      $1, $2, $3, $4, 'Frontend engineer', 'OWNERSHIP_CONTEXT',
      'What part of the strongest example did you own, and which decisions were yours?',
      'NEEDS_MORE_OWNERSHIP_CONTEXT', 'EASIER', 'LESS_TIME',
      'Add one concrete decision.'
    )`,
    [id, userId, briefId, roleMapId],
  );
}

async function prepare(userId) {
  const result = await db.query(
    "select * from public.prepare_account_deletion($1)",
    [userId],
  );
  assert.equal(result.rows.length, 1);
  return result.rows[0];
}

async function functionDefinition() {
  const result = await db.query(
    "select pg_catalog.pg_get_functiondef('public.prepare_account_deletion(uuid)'::regprocedure) as definition",
  );
  return result.rows[0].definition;
}

async function countOwned(table, userId) {
  assert.match(table, /^(?:recruiter_role_evidence_maps|candidate_evidence_reviews)$/u);
  const result = await db.query(
    `select count(*)::integer as count from public.${table} where user_id = $1`,
    [userId],
  );
  return result.rows[0].count;
}

async function reviewReference(reviewId) {
  const result = await db.query(
    "select user_id::text, role_map_id::text from public.candidate_evidence_reviews where id = $1",
    [reviewId],
  );
  return result.rows[0] ?? null;
}

async function authUserExists(userId) {
  const result = await db.query(
    "select exists(select 1 from auth.users where id = $1) as present",
    [userId],
  );
  return result.rows[0].present;
}

async function expectCode(code, callback) {
  let caught;
  try {
    await callback();
  } catch (error) {
    caught = error;
  }
  assert.equal(caught?.code, code);
}

async function cleanup() {
  await db.query(
    "delete from auth.users where id = any($1::uuid[])",
    [allUsers],
  );
}
