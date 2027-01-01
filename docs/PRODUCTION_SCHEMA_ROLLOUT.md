# Production Schema Rollout Authority

**Current decision:** `V1–V15 AND ISSUE #195 REPAIR VERIFIED; V16 NOT AUTHORIZED` — the account-deletion repair is applied and postflight-verified; V16 remains repository-pending and unapplied; SkillMint remains launched with controlled account admission

This is the current authority for SkillMint Production schema rollout. The dated December 28 founder approval authorized and completed exactly the Issue #195 repair; it does not authorize V16 or another Production mutation. Any future approval must identify exactly one reviewed artifact and merged `main` SHA, the Production target, operator and maintenance window, abort/recovery contract, and required postflight. It must not authorize any other migration, analytics activation, hosted Auth changes, SMTP, domains, billing, or ungated account provisioning.

The Issue #195 repair is timestamped after V16. The reviewed disposable workdir supplied the 16 already-applied migrations plus only the repair, allowing the repair to be applied without V16. V16 is now the earlier missing migration. Do not use a normal push for V16: it requires a separately reviewed `--include-all` inventory and dry run that list V16 alone, fresh recovery evidence, and new founder approval.

## Latest connected Production evidence

Fresh evidence dated December 28, 2026 reconfirms the canonical Supabase project `skillmint-beta` as `ACTIVE_HEALTHY` with this Production migration history. V16 remains absent and the Issue #195 repair is present once. Catalog and rollback-contained behavior inspection returned the exact frozen `prepare_account_deletion(uuid)` result type, owner `postgres`, `SECURITY DEFINER`, `search_path=pg_catalog`, denied `PUBLIC`/`anon`/`authenticated` execution, allowed `service_role` execution, present V14 lifecycle cleanup, restored recruiter-map/candidate-review branches, cross-account isolation, retry convergence, fail-closed partial deletion, and zero synthetic residue. No real user or identity was deleted.

1. `20260723000100`
2. `20260723000200`
3. `20260723000300`
4. `20260723000400`
5. `20260723000500`
6. `20260723000600`
7. `20260723000700`
8. `20260727000750`
9. `20260727000800`
10. `20260730000900`
11. `20260823001000`
12. `20260823001100`
13. `20260829001200`
14. `20260911001300`
15. `20260911001350`
16. `20260912001400`
17. `20261210171711`

Production migration history is reconciled through **V15 plus the Issue #195 repair**, including the later-timestamped V14 candidate lifecycle migration. V10–V12 were applied during the September 2 maintenance window; V13 was applied later as the access-request release; V15 was applied during the bounded OAuth deletion rollout; V14 was subsequently applied and catalog-verified. V16 remains unapplied:

- `20260823001000_schema_v10_two_sided_beta_foundation.sql`
- `20260823001100_schema_v11_recruiter_evidence_review.sql`
- `20260829001200_schema_v12_account_persona_authority.sql`
- `20260911001300_schema_v13_access_requests.sql`
- `20260911001350_schema_v15_oauth_deletion_reauthentication.sql` — applied and catalog-verified in Production
- `20260912001400_schema_v14_candidate_job_lifecycle.sql` — applied and catalog-verified in Production
- `20261013184117_proof_brief_share_expiry.sql` — repository-pending and unapplied
- `20261210171711_restore_v11_account_deletion_cleanup.sql` — applied and catalog/behavior-verified in Production on December 28

The same recorded lineage contains fourteen ordinary `public` tables: the seven V1–V9 tables plus `account_personas`, `proof_briefs`, `recruiter_role_evidence_maps`, `candidate_evidence_reviews`, `access_requests`, `oauth_deletion_reauth_intents`, and `candidate_job_lifecycle`. The connected inspection recorded every ordinary `public` table with RLS enabled and `analytics_events` as force-RLS with no authenticated table access.

That inspection also recorded `public.rls_auto_enable()` as present, owned by `postgres`, `SECURITY DEFINER`, with `search_path=pg_catalog`. Its attached enabled event trigger was `ensure_rls`, on `ddl_command_end`, for `CREATE TABLE`, `CREATE TABLE AS`, and `SELECT INTO`. That shape matches the repository V9 contract.

Direct catalog ACL inspection previously observed table-specific grants rather than an all-zero API-role ACL surface:

| Table | Observed direct API-role table ACLs |
| --- | --- |
| `active_resume_selections` | `authenticated=DELETE` |
| `analytics_events` | `service_role=INSERT` |
| `beta_feedback` | `authenticated=SELECT,INSERT`; `service_role=ALL` |
| `career_snapshots` | `authenticated=SELECT`; `service_role=ALL` |
| `job_matches` | `authenticated=SELECT,INSERT,UPDATE,DELETE`; `service_role=ALL` |
| `profiles` | `authenticated=SELECT,INSERT,UPDATE`; `service_role=ALL` |
| `resume_analyses` | `authenticated=SELECT,INSERT,DELETE`; `service_role=ALL` |

This table records only observed direct table ACL entries. It does not by itself prove effective privilege after column grants, RLS, functions, role inheritance, or other PostgreSQL/Supabase authorization layers. Those boundaries remain mandatory preflight/postflight checks.

The September 2 execution used pinned Supabase CLI `2.109.1` and repository migration bytes. Each migration was exposed, hash-checked, dry-run, applied, and postflight-verified separately. The resulting remote migration versions match the repository versions exactly; a final dry run reported the remote database up to date.

No backup contents, credentials, row contents, or user identifiers were recorded in this authority. Transaction-scoped behavioral postflight created only synthetic rows inside a single rollback-bound transaction and verified that zero synthetic users or application rows persisted.

## Source of truth

Before rollout work, fetch current `main` and re-read `supabase/migrations/manifest.json`. The manifest is authoritative for migration file order, paths, and hashes. Its `generated_for.production` metadata is reconciled to connected Production history: V1–V15, including V14, and the Issue #195 repair are verified as applied; only V16 is pending.

If migration order/hashes, connected Production evidence, and this authority disagree, stop before any Production write.

The repository manifest currently defines this exact ordered chain:

1. `20260723000100_schema_v1.sql`
2. `20260723000200_schema_v2_feedback.sql`
3. `20260723000300_schema_v3_data_controls.sql`
4. `20260723000400_schema_v4_account_deletion_security.sql`
5. `20260723000500_schema_v5_analytics_events.sql`
6. `20260723000600_schema_v6_analytics_aggregation.sql`
7. `20260723000700_schema_v7_analytics_acl_hardening.sql`
8. `20260727000750_lifecycle_function_acl_normalization.sql`
9. `20260727000800_schema_v8_active_resume_selections.sql`
10. `20260730000900_public_rls_auto_enable_acl_normalization.sql`
11. `20260823001000_schema_v10_two_sided_beta_foundation.sql`
12. `20260823001100_schema_v11_recruiter_evidence_review.sql`
13. `20260829001200_schema_v12_account_persona_authority.sql`
14. `20260911001300_schema_v13_access_requests.sql`
15. `20260911001350_schema_v15_oauth_deletion_reauthentication.sql`
16. `20260912001400_schema_v14_candidate_job_lifecycle.sql`
17. `20261013184117_proof_brief_share_expiry.sql`
18. `20261210171711_restore_v11_account_deletion_cleanup.sql`

Production is reconciled through V15, including V14, plus the Issue #195 repair. V16 is pending and unauthorized. Because V16 is now an earlier missing migration, a future rollout requires an explicit `--include-all` inventory/dry run that lists only V16. No applied migration may be edited in place. Any later schema execution requires fresh rollout evidence and its own approval.

Provider signup, analytics activation, invitations, hosted Auth changes, SMTP, domains, billing, and account-level provider configuration remain separately controlled.

## Superseded July evidence record

The statements in this section are retained only to preserve the historical evidence contract and must not be used as current rollout facts. The July inventory described an `exact V1+V2 versioned catalog baseline plus the known untracked` drift, said migration `history is **unknown**, not absent`, and said `table-grant visibility is **unknown**`. It also recorded that the `function owner and event-trigger contract were not captured` and that the function body had not been captured.

That same July record said: `Provider signup is disabled and email login is enabled`, `Analytics remains disabled`, `Public launch, invitations` and hosted configuration changes were not authorized, and `Changing default function privileges was rejected`. It also stated `The expected write downtime is **unknown**` because Production-representative timing had not been measured. The August 31 and September 1 connected evidence supersede those catalog/history visibility limits; hosted Auth or operational settings must still be freshly verified before execution rather than assumed from this historical note.

Backup files and user data must never enter Git, CI artifacts, application logs, email, or chat.

## Rehearsal and recovery evidence

### Issue #195 disposable-workdir gate

The operator workdir is generated, not hand-curated. From the exact reviewed
commit, run `node scripts/account-deletion-repair-rollout-rehearsal.mjs
--prepare <absolute-nonexistent-path>`. The generator accepts only manifest
entries classified as verified Production history plus the exact repair. It
verifies the source and migration hashes, writes a sanitized operator manifest,
and rejects a path inside the repository. Its exact inventory is `config.toml`,
the sixteen applied migrations, the repair migration, and the operator
manifest—never V16, roles, seed, `.env`, credentials, or user data.

Protected CI must first reset its isolated local target through
`20260912001400` and then run
`npm run test:account-deletion-repair-rollout:local`. Pinned Supabase CLI
`2.109.1` must report exactly the repair from a local `db push --dry-run`; the
database regression then applies the SQL directly only to the disposable local
database before V16 exists. This proves ordering and dependency independence
without a hosted write. Any other pending file fails the job.

Production remains a separate, non-mutating preflight. After a named operator
links only the generated workdir to the freshly verified target, both
`migration list --linked` and `db push --dry-run --linked` must be captured.
The latter must list only
`20261210171711_restore_v11_account_deletion_cleanup.sql`. Do not pass
`--include-all`, `--include-roles`, `--include-seed`, or `--yes`; do not run a
non-dry push. The December 16 connected catalog evidence is fresh for review,
but it does not replace an execution-window preflight or authorize a write.

PR #64 established the isolated repository-controlled migration rehearsal through V12. The harness covers absent, compatible, and incompatible V9 drift states and fails closed on incompatible state.

PR #73 added and passed bounded migration timing and lock-recovery verification against the isolated local Supabase path. It proves the current migration artifacts can fail within the tested lock bound and recover after contention is released.

On September 1, 2026, a real-host recovery session against exact application main `ce1677d6b9a526662a7032039620c0c9ef521270` completed the required recovery proof without putting backup contents or credentials in Git, CI, email, or chat. The session:

- verified Production target identity and V9 migration history read-only;
- created an owner-only logical Production backup outside Git and recorded a checksum privately;
- restored that backup into an isolated environment;
- reconciled row counts without exposing row contents;
- verified ACL/RLS, functions, triggers, deletion relationships, and recovery implications;
- replayed migration and rollback behavior against the restored state; and
- measured representative V10→V12 completion at **2.66 seconds**.

For the exact recovery inputs and unchanged V10–V12 artifacts, **backup → isolated restore/recovery is PASSED**. Do not repeat it without changed inputs, fresh drift, or a concrete defect.

This recovery result did not by itself authorize the later public launch. Public launch status remains separate from schema execution and is now governed by #130's launched-with-controlled-throughput acceptance.

### October 15, 2026 V16 preflight and recovery certification

An independent read-only preflight against canonical `main` `4e2d8618a6658749d59a77a70eafcf4258d44d58` reconfirmed Production project `skillmint-beta` and its connected provider identity, Free plan, healthy PostgreSQL `17.6.1.141`, exact history through V15 including V14, and V16 absent. The raw project reference remains outside current release documentation. The V16 source and migration copies are byte-identical at SHA-256 `99166341fa448a69fdc4a13e03610a724e38eaeb3313e089828e5487d3a39d12`. Pinned Supabase CLI `2.109.1` produced a non-mutating dry run containing only `20261013184117_proof_brief_share_expiry.sql`, with no unexpected migration or seed operation.

The existing October 14 logical backup was retained rather than replaced. The owner-only APFS sparse image is AES-256 encrypted, FileVault-protected, and opened read-only using a random key stored in the macOS login Keychain. The image SHA-256 is `32f7d7a0317698cecdd146ac0d96c58ff5bf2d8b14d230f966ff170a6a9819cf`; the private recovery manifest SHA-256 is `280628953a917ee0509eaaa09925c7f9c034ad0c8753d6de1469cca139b7deea`. Component checksums verified without exposing backup contents:

| Component | Bytes | SHA-256 |
| --- | ---: | --- |
| roles | 358 | `4350a72b5ec109888e740c17f3eb4da2fcd95ab73af26499538ed0bf615db543` |
| schema | 72,207 | `bf66271f00ae9fe8e55ce2eb649dd34272e68a841f2bc5556be67048b429a8cd` |
| data | 82,732 | `dcc671094724a9cadb2da9d4f21bc436720016227558d96c0d107ae19cdf4af2` |
| migration history | 127,781 | `c88c7a441329da568d6d58e9a9a6ecac0585f241ca9b59218505e58a5601356b` |

The exact components restored in one transaction into a disposable local Supabase/PostgreSQL `17.11` target. The database restore completed in approximately **0.41 seconds**. Counts across application, Auth, migration-history, and Storage metadata matched the read-only Production inventory without retrieving row contents. All fourteen `public` tables had RLS; invalid constraints were zero; negative anonymous/authenticated probes failed closed; the rollback-contained automatic-RLS probe did not persist. Function definitions and execute grants matched Production, including anonymous/authenticated-only execution for `get_shared_proof_brief`, service-role-only execution for `submit_candidate_evidence_review`, and postgres-only execution for `rls_auto_enable`.

After the documented local-only reconciliation steps, complete catalog fingerprints matched the read-only Production inventory:

| Surface | Fingerprint |
| --- | --- |
| functions | `469337a3a9058e4884a08eaeb4b37c32` |
| relations | `002ebed931927b484dbf7672b519070d` |
| policies | `f0ba3157be26c3cba50fce26403471c6` |
| constraints | `b2735eaf0e540cfe3611486365b3f722` |
| triggers | `472a0fcd4a591871e402865c02308dae` |
| event triggers | `ea8fb42a2e44732357c17c50fba00c44` |

The official logical components require two explicit recovery steps: create the empty `supabase_migrations.schema_migrations` target before replaying migration history, then normalize API-role ACLs from the schema dump and recreate the global `ensure_rls` event trigger from the reviewed Production/repository contract. Both were proven only on the disposable target. The final local `postgres` role was returned to non-superuser state, the target was destroyed without another backup, the encrypted image was unmounted, and no container or volume remained.

The dump covers roles, database schemas/data, Auth database rows, Storage database metadata, and migration history. It does **not** cover Storage object bytes, JWT/API/database credentials, custom-role passwords, hosted Auth/OAuth/SMTP/redirect/CAPTCHA configuration, Edge Functions or secrets, Vercel configuration, DNS, firewall, or other provider settings. The captured state contained zero Storage buckets and zero Storage objects, so there were no object bytes to transfer for this backup; that fact does not cover future Storage state. Total service-recovery time remains unmeasured, and provider-managed restore/PITR is not claimed.

This backup certification expires at `2026-10-21T11:14:05Z`. If V16 is not separately authorized by then, create and certify a fresh backup before any rollout. After successful postflight or cancellation, delete the encrypted image and Keychain item within 24 hours under the private retention record.

### December 27–28, 2026 Issue #195 recovery and rollout record

A fresh encrypted logical capture passed checksum verification, independent
read-only remount, isolated PostgreSQL restore, catalog and migration-history
reconciliation, ownership, effective ACL, RLS, and Issue #195 object recovery
checks on December 27. The December 28 founder approval relied on that still
eligible checkpoint and named the exact canonical `main`, target, migration,
hash, operator/recovery owner, maintenance window, abort conditions, and
postflight.

Pinned Supabase CLI `2.109.1` linked only the manifest-generated disposable
workdir. The immediate dry run listed exactly
`20261210171711_restore_v11_account_deletion_cleanup.sql`; V16, roles, seeds,
environment files, and credentials were absent. The legitimate migration
mechanism applied that file and recorded version `20261210171711`. The CLI then
reported a non-fatal catalog-cache warning because its internal pg-delta
runtime could not read a temporary CA path. Independent migration history and
database postflight passed, so no retry or history repair was attempted.

Postflight verified 17 history rows with the repair once and V16 absent; the
frozen function signature, owner, `SECURITY DEFINER`, safe search path, and
service-role-only execution; V14 lifecycle logic; both restored V11 cleanup and
absence branches; all-public-table RLS; Account A/B isolation; retry
convergence; fail-closed partial deletion; and zero persistent synthetic rows.
The exact canonical application deployment remained `READY` and returned HTTP
200 with valid TLS.

Immediately before disposal, the encrypted artifact was unmounted, owner-only,
and matched its private recorded checksum. After successful postflight, the
artifact, dedicated image key, temporary database password, helpers, operator
workdir, and link metadata were deleted and verified absent under the approved
retention procedure. This recovery checkpoint cannot be reused for V16.

## Production rollout gate result

| Control | Current verified state | Gate |
| --- | --- | --- |
| Migration history | Exact connected Production history through V15, including V14, plus the Issue #195 repair once; V16 absent | **ISSUE #195 PASSED**; V16 remains separately blocked and requires explicit `--include-all` review |
| Public ordinary tables | Fourteen expected lineage tables with RLS | **PASSED** |
| Public table ACLs | Direct and effective RLS/column/function privilege probes | **PASSED**; no anonymous table access or authenticated write path to the four new tables |
| `public.rls_auto_enable()` | Present; owner `postgres`; `SECURITY DEFINER`; `search_path=pg_catalog` | **PASSED** |
| Event trigger | `ensure_rls`, enabled on `ddl_command_end` for `CREATE TABLE`, `CREATE TABLE AS`, `SELECT INTO` | **PASSED** |
| Isolated migration rehearsal | Merged PR #201 passed exact-head replay and account-deletion regression coverage; the December 28 operator workdir and linked dry run excluded V16 | **PASSED AND EXECUTED FOR ISSUE #195 ONLY** |
| Lock/timing rehearsal | Bounded lock failure/recovery passed; real-host representative V10→V12 completed in 2.66s | **PASSED**; Production statements ran under the reviewed lock and statement limits |
| Backups/recovery | The December 27 logical capture was checksum-verified and restored locally; it was disposed with its key after successful December 28 postflight | **PASSED FOR ISSUE #195, THEN DISPOSED**; fresh recovery evidence is required before V16; full-service/provider restore remains unproved |
| Persona authority | Authenticated persona writes absent; service assignment preserved; identity immutable | **PASSED** |
| Proof Brief and recruiter-review boundaries | Publish/revoke/review/feedback, cross-owner denials, and deletion cascades | **PASSED** in rollback-bound Production postflight |
| Hosted Auth/security | Signup disabled; email login remains enabled; email confirmation disabled | **PASSED for fail-closed admission**; not sufficient for external email/password beta |
| Analytics | Collection endpoint disabled; force-RLS and ACL boundary unchanged | **PASSED** and remains disabled |
| Deployed application compatibility | Production deployment on exact preflight `main`; routes and protected APIs healthy; no runtime error cluster | **PASSED** |

Cost or schedule pressure does not waive recovery, security, privacy, or authorization gates.

## Exact-version execution transport result

The exact-version transport gate is satisfied. The execution path preserved repository migration versions `20260823001000`, `20260823001100`, and `20260829001200` exactly.

Do **not** use a migration mechanism that generates new remote-only migration timestamps. In particular, the currently available Supabase MCP `apply_migration` action does not expose a version parameter and may generate its own server-side migration timestamp. Using that path would create migration-history drift against the repository files and would violate the no-history-repair rule.

The accepted path was pinned Supabase CLI `db push` from a trusted local environment with the existing linked Production credentials. This result does not authorize another execution or allow secrets to be copied into GitHub Actions or chat.

Never apply the SQL with `execute_sql` and then manually insert or repair migration-history rows. Migration history must be produced by the legitimate migration mechanism, not edited to force progress.

## Executed V10 → V12 sequence record

Immediately before and during the maintenance window, the operator:

1. Fetch current `main`, migration manifest, exact V10/V11/V12 hashes, this authority, and current status docs.
2. Require exact Production target `skillmint-beta` and exact history through `20260730000900`, with V10–V12 absent.
3. Re-verify the seven V1–V9 `public` tables and the V9 function/trigger/owner/search-path contract.
4. Re-verify direct ACLs and effective RLS/column/function privilege probes; do not infer effective access from `relacl` alone.
5. Require recovery evidence still applicable to the unchanged migration/harness/data-shape inputs. If those inputs changed materially, repeat the recovery proof before writing.
6. Recompute the exact V10, V11, and V12 hashes and require manifest equality.
7. Review V10 default-private Proof Brief behavior, ownership, token-hash boundaries, RLS/ACL, deletion cleanup, and server-owned persona assignment.
8. Review V11 recruiter-review ownership, token consumption, candidate-feedback isolation, RLS/ACL, and deletion behavior.
9. Review V12 immutable Candidate/Recruiter persona authority and the application authorization assumptions that consume it.
10. Set an explicit lock/timing abort threshold from the reviewed 2.66-second representative evidence and prior bounded lock rehearsal.
11. Confirm analytics remains disabled and hosted Auth/security boundaries match the reviewed state.
12. Use only an execution transport that records the existing V10/V11/V12 migration versions exactly.

Every listed execution item passed. A future schema rollout returns to `NO-GO` until a new forward migration and fresh evidence satisfy a new authority.

## Historical V10→V12 rollback contract

Before the first Production write, record the maintenance-window rollback contract in the operator session:

- **Change:** apply only V10 → V11 → V12, in order, from the exact reviewed repository bytes.
- **Success:** each exact version appears once in migration history; postflight catalog/RLS/ACL/function/trigger/Auth checks pass; analytics remains disabled.
- **Abort:** unexpected history/catalog drift, hash mismatch, lock/timing threshold breach, data anomaly, ownership/RLS/ACL mismatch, Auth regression, persona/Proof Brief/recruiter-review authorization failure, unexpected analytics activation, or incomplete postflight.
- **Rollback:** stop forward writes immediately and use the verified recovery artifact/isolated-restore procedure when state compatibility requires database restoration. An older Vercel deployment does not reverse schema.
- **Caveat:** once application/user writes rely on V10–V12, code rollback alone is not state rollback. Recovery decisions must account for data created under the new schema.

## Historical V10→V12 Production execution and postflight rules

Founder authorization dated September 1, 2026 permitted the reviewed V10 → V11 → V12 Production rollout once all documented execution gates were freshly green. The rules below are retained as the historical execution contract for that completed rollout.

Before each migration, the operator verified target project, current migration history, and exact artifact hash, applied only V10 → V11 → V12 in order, and stopped on any anomaly.

After V12, the historical postflight required:

- exact migration history through `20260829001200` with no unexpected versions;
- expected new tables, constraints, indexes, triggers, functions and owners;
- RLS enabled on every new exposed-schema table;
- authenticated users unable to insert/update/delete `account_personas`;
- service-role persona assignment path preserved;
- V12 persona identity immutability trigger present;
- default-private Proof Brief behavior and revocation contract preserved;
- recruiter role-map and structured-review ownership boundaries preserved;
- V9 `rls_auto_enable()` and `ensure_rls` event-trigger contract unchanged;
- existing login continuity and reviewed signup/registration boundary unchanged;
- analytics still disabled; and
- no unexpected pending migration versions.

At that time, controlled beta remained **CLOSED** after schema postflight until the then-current release-only gates were satisfied. That dated release state is historical; it does not override the current launched-with-controlled-account-admission decision at the top of this authority.

### September 2, 2026 execution record

- Preflight matched exact current `main`, exact canonical Production identity, exact V1–V9 history, absent V10–V12 objects, and reviewed migration hashes.
- The deployed Production application was `READY` on the exact preflight `main`; route, security-header, signup-closure, protected-API, and disabled-analytics checks passed. The only smoke failure was the already-known missing privacy/support contact.
- V10, V11, and V12 were applied separately and in order through the pinned exact-version transport. Each step was preceded by a one-migration dry run and followed by connected history/catalog/security verification.
- Exact postflight history ends at `20260829001200`; all expected tables, functions, triggers, constraints, owners, RLS, ACL, Auth, and deletion boundaries matched the reviewed contract.
- A rollback-bound Production behavioral probe passed Candidate/Recruiter isolation, persona immutability, Proof Brief publish/revoke, recruiter review, candidate feedback, negative cross-owner access, and deletion relationships. The transaction rolled back and a separate count check confirmed zero persistent synthetic users or rows.
- Final CLI history matched all thirteen repository versions and the final dry run reported the remote database up to date.
- Signup remained closed, email login remained enabled, analytics remained disabled, and controlled beta remained closed at that September 2 checkpoint.

## V16 independent execution gate

V14, V15, and the Issue #195 repair are applied and catalog-verified. V16 remains **unapplied to Production and unauthorized**. Because it is now the earlier missing migration, the normal migration path remains blocked. PR merge or application deployment does not authorize schema execution.

Before seeking separate exact-version V16 approval, require:

1. the exact merged `main` SHA and V16 SHA-256 to match the reviewed manifest and both byte-identical SQL copies;
2. a read-only Production preflight confirming the exact target, history through V15 including V14, V16 absent, both current function definitions/owners/search paths/grants, no unexpected drift, and the count and age distribution of active unrevoked `LINK_ONLY` shares without exposing tokens or candidate data;
3. exact-head `quality`, OAuth, CodeQL, READY Preview, isolated V1–V16 replay/idempotency, bounded lock recovery, and database tests for fresh, exact-boundary, expired, revoked, replaced, malformed, cross-owner, deletion, and transactional race behavior;
4. a pinned Supabase CLI `2.109.1` `--include-all` inventory and dry run proving V16 is the only pending version; never use a transport that invents a timestamp or marks unapplied SQL as applied;
5. a dated approval naming the exact artifact, target, operator/window, abort thresholds, and recovery owner; and
6. postflight proving the exact history, both function definitions, owners, search paths and grants, expiry behavior, unchanged allowlisted projection, zero unexpected versions, and zero durable synthetic rows.

V16 is transactional and changes only two function definitions plus their grants/comments. Before execution, the operator must record that a pre-commit error rolls the transaction back; after commit, containment is to stop promotion and direct traffic as needed, then use a reviewed forward repair or the verified backup/isolated-restore procedure. Do not restore the indefinite-share definitions merely to make the UI green, and do not treat an older Vercel deployment as a database rollback.

Even if every prerequisite passes, this document does not authorize execution. V16 Production application requires a new separate dated approval; the now-resolved Issue #195 approval cannot be reused. This schema gate does not open signup or public OAuth; #130 continues to govern admission and launch quality.

### Tested recovery and forward-repair runbook

The Issue #195 repair is complete. These V16 steps remain blocked on a fresh
post-repair recovery certification and separate stage-specific founder
approvals.

1. Before the window, reverify canonical `main`, target identity, remote history, V16 absence/hash, active-share aggregate, a fresh recovery artifact and every component checksum, retention deadline, free disk space, operator, recovery owner, and observability.
2. Require exact 17-version history including the Issue #195 repair, then require the pinned CLI `--include-all` dry run to list only V16 and no seed. Do not execute if any evidence has changed or expired.
3. If execution is authorized, apply only the exact V16 artifact under the reviewed transaction/lock/statement bounds. A pre-commit failure must leave history and both function definitions unchanged.
4. Immediately postflight the exact migration history, definitions, owners, search paths, grants, expiry boundary, unchanged RPC projection, current-share behavior, and absence of durable synthetic rows. Do not promote or widen admission while postflight is incomplete.
5. If post-commit behavior is wrong, contain the affected sharing/review path and prepare a reviewed forward-only repair. Do not edit migration history, restore indefinite sharing merely to clear a UI failure, or assume a code rollback reverses the database.
6. Restore only by incident decision into a freshly isolated PostgreSQL 17/Supabase environment first: verify checksums, restore roles/schema/data in one fail-fast transaction, recreate the migration-history target before its COPY, normalize API-role ACLs, recreate `ensure_rls`, and compare counts plus catalog fingerprints before considering any Production recovery plan.

The historical October database restore measured approximately 0.41 seconds.
That artifact and the later December checkpoints are disposed or expired and
cannot support V16. A new recovery point is required. Full-service recovery
time, provider configuration and external Storage bytes remain separate gates.

### Unsigned V16 authorization record

This record is deliberately incomplete and confers no authority:

| Field | Required value |
| --- | --- |
| Decision | `UNSIGNED — V16 NOT AUTHORIZED` |
| Canonical main | Last verified `ff61db743534e439b3265fe249a397ff6ccb7326`; reverify the merged PR #207 SHA before signing |
| V16 artifact | `20261013184117_proof_brief_share_expiry.sql` |
| V16 SHA-256 | `99166341fa448a69fdc4a13e03610a724e38eaeb3313e089828e5487d3a39d12` |
| Production target | `skillmint-beta`; connected provider identity re-verification required |
| Operator | `UNASSIGNED` |
| Maintenance window | `UNSCHEDULED` |
| Recovery owner | `UNASSIGNED` |
| Recovery artifact | `NONE CURRENT — fresh post-repair capture and certification required`; historical October/December artifacts are ineligible |
| Required approver | Founder or separately delegated release authority; name, decision, date, and scope required |

Technical readiness is **BLOCKED — NOT READY FOR PRODUCTION MIGRATION APPROVAL**.
The December 28 repair checkpoint is complete, but no retained artifact can be
reused. Fresh post-repair encrypted capture/restoration, read-only hosted
preflight, linked V16-only dry run, operator/window/recovery owner and founder
execution approval remain required. The December 29 work below is isolated
engineering evidence and does not clear those gates.

### December 29 post-repair recovery profile and V16 rehearsal

PR #206 merged through protected `main` at
`ff61db743534e439b3265fe249a397ff6ccb7326`; exact post-merge CI and OAuth passed,
CodeQL passed, and Vercel Production is `READY` from that SHA. Issue #195 is
closed with its bounded acceptance recorded. No Production database connection
was made during this reconciliation.

The recovery harness defaults to `post-repair-v15`, requiring exactly the 16
historical versions plus `20261210171711`, with V16 absent. It verifies the full
deletion-function body against the hash-pinned repair, the frozen result type,
owner `postgres`, `SECURITY DEFINER`, `search_path=pg_catalog`, PUBLIC/anon/
authenticated denial and service-role execution. The explicit
`--recovery-profile pre-repair-v15` profile preserves historical 16-version
restoration/rehearsal coverage; new captures reject it. Profile mismatch,
missing/extra/duplicate migrations, body/ACL drift and checksum corruption fail
closed. Synthetic exports are labeled as synthetic and require an empty local
application/Auth fixture plus the local-reset guard.

The isolated rehearsal starts through `20260912001400`, verifies the historical
profile, applies the repair through the legitimate local CLI mechanism, then
verifies the 17-version profile. From that state,
`node scripts/proof-brief-share-expiry-migration-integration.mjs --post-repair-rollout`
proves ordinary push rejects the earlier missing V16 and `--include-all`
dry-run lists exactly `20261013184117_proof_brief_share_expiry.sql`. Local
application yields all 18 exact versions and leaves the repaired deletion
function unchanged. V16 replay, function/ACL rollback, 16 Proof Brief checks
and 23 recruiter-evidence checks passed, including exact expiry boundaries,
revocation/replacement, cross-owner denial and blocking-lock races. The repair
and V16 SQL hashes remain respectively
`ca0343893b9999bac1fec4386682e10d7afdc2dee2561fd510705e5ee3218b74` and
`99166341fa448a69fdc4a13e03610a724e38eaeb3313e089828e5487d3a39d12`.

For a future separately authorized operator stage, generate a new external
workdir with `node scripts/proof-brief-share-expiry-migration-integration.mjs
--prepare-v16 <absolute-nonexistent-path>`. Its manifest contains all 17 applied
versions plus only V16 as pending. Source/migration hashes are checked; seeds,
roles, environment files and credentials are absent. Reverify the exact
target/history/security contract before any separately authorized linking.
The eventual linked dry run must use pinned CLI `2.109.1`, `--include-all`, and
list V16 alone. This document grants no hosted authority.

The synthetic complete restore fixture must include the provider-style global
`rls_auto_enable()` function and event trigger; repository V9 intentionally
does not create absent drift. An incomplete empty fixture failed that unchanged
gate. The fixture setup uses transaction-contained local role elevation for
event-trigger creation and returns `postgres` to non-superuser state. This is
synthetic recovery evidence only; no private artifact or Production data was
read.

The complete five-component synthetic export then restored successfully with
the final harness: `SKILLMINT_SYNTHETIC_RECOVERY_DRILL=PASS`, profile
`post-repair-v15`. Checksums, exact 17-version history, repaired function body,
ownership, effective ACLs, event trigger, all-table RLS, row-count reconciliation
and final non-superuser restore-role state passed. The disposable restore
containers/workdir and exported synthetic fixtures were removed. This is local
procedure proof; the fresh encrypted Production recovery gate remains open.

### CLI 2.109.1 temporary CA-path warning

The official [`v2.109.1` source](https://github.com/supabase/cli/tree/6d4c19870ed213ba7f682f117d0345c8a40bfa94)
explains the December 28 post-commit warning. `apps/cli-go/internal/db/push/push.go`
calls the best-effort catalog cache after `ApplyMigrations` succeeds and prints
its error as a warning. `internal/gen/types/pgdelta_conn.go` writes a CA bundle
and returns `/workspace/supabase/.temp/pgdelta/pgdelta-target-ca.crt`, but
`internal/db/pgcache/cache.go` mounts only the Deno cache, omitting the workspace.
The separate `internal/db/diff/pgdelta.go` exporter includes the workspace
mount. `RunEdgeRuntimeScript` forwards only the supplied mounts.

A disposable network-disabled container reproduced the inaccessible path with
the cache mount shape and a successful read when the synthetic workspace was
mounted read-only. This demonstrates the missing-mount mechanism; it does not
claim a new hosted reproduction or an upstream fix. Keep TLS verification
intact. Do not retry a committed migration or repair history because catalog
caching warned. Verify history and security/behavior independently and escalate
any substantive postflight failure under the incident procedure. A future
operator must review the pinned CLI's cache warning disposition before approval.

## December 22–23 recovery checkpoint (PR #205 evidence)

Local synthetic investigation proved that the interactive password path used by
the native `security add-generic-password -w` command truncates input at 128
bytes. That path is rejected for Issue #195.

The reviewed local correction separates the passwordless database URL from the
database password. The recovery harness accepts the password separately,
passes only the passwordless URL in the pinned Supabase CLI argument vector,
and supplies the password through `PGPASSWORD`; direct `pg` access likewise
receives separate connection-string and password fields. Error redaction covers
the separate password value. A local macOS Security-framework helper stores the
password as a dedicated generic-password Keychain item from standard input,
fails rather than overwriting an existing replacement, and performs exact
read-back before reporting success. It does not use `-A`, `-T`, secret command
arguments, or the rejected prompt path.

The template validator accepts the current Dashboard placeholder
`[YOUR-DATABASE-PASSWORD]` and the older `[YOUR-PASSWORD]` spelling. It does not
hard-code a pooler cluster index: Supabase documents that the index can vary.
It still requires an official shared-pooler hostname, the exact SkillMint
project-reference username, Session mode port `5432`, database `/postgres`, and
an approved placeholder. Template-only validation runs before any password
prompt and reports only the failing component, never the supplied value.

Synthetic evidence passed exact round trip above 128 bytes, reserved-character
and Unicode preservation, incorrect-value rejection, duplicate rejection,
empty-input rejection, process-argument inspection, and post-test Keychain
absence. The founder then created and validated the password-only replacement
interactively; no credential value entered chat, Git, process arguments, or
repository files.

During the separately authorized December 22 window, the pinned Supabase CLI
`2.109.1` authenticated through the exact Session pooler target with certificate
verification and captured a fresh owner-only logical backup inside AES-256
encrypted local storage. Read-only before/after evidence matched exact
Production history through V15 and fourteen expected `public` tables; V16 and
the Issue #195 repair remained absent. Component checksums and an independent
read-only image remount passed. No hosted write, linked dry run, migration, or
identity deletion occurred.

The isolated restore exposed three recovery-harness defects without mutating the
captured files: the disposable Auth schema was older than two non-empty
`auth.one_time_tokens` columns, running the schema as `supabase_admin` inherited
unsafe default function grants, and the ordinary schema dump omitted the global
`ensure_rls` event trigger. The local correction now:

- adds only the exact nullable `expires_at timestamptz` and `link_token_hash
  text` compatibility columns when absent and fails on any conflicting shape;
- applies role settings as `supabase_admin` but creates restored objects as
  `postgres`, preventing direct `anon` and `authenticated` function grants from
  the restore role's defaults;
- verifies service-role-only effective execution for
  `prepare_account_deletion(target_user_id uuid)`; and
- recreates `ensure_rls` only after validating the exact frozen function
  contract, then transactionally assigns the trigger to `postgres` and returns
  local `postgres` to non-superuser state; any failure rolls back the temporary
  elevation. Restore-command failures expose only a fixed diagnostic label so a
  rejected COPY field cannot enter terminal or CI output.

Independent synthetic PostgreSQL and pinned local-Supabase fixtures reproduced
the unsafe default-privilege path, proved the split-role correction, preserved a
16-version migration-history fingerprint, verified trigger owner/tags and
effective ACLs, and failed closed on a pre-existing trigger.

During the separately authorized December 23 local-only window, repository
retention policy permitted prospective reuse because neither a successful
postflight nor cancellation had occurred; the new authorization did not waive a
past deletion obligation. The image hash remained
`93bc380073b258923ec161d399199a118a81f005a58efa33c6de695ccd7bebdb`.
The corrected harness completed the isolated restore from a read-only mount and
reported `SKILLMINT_PRODUCTION_RECOVERY_DRILL=PASS`. It reconciled the exact
V1–V15 migration history, fourteen expected `public` tables, role ownership,
default/effective privileges, the service-role-only account-deletion function,
V14 lifecycle preservation, expected absence of the unapplied recruiter-map and
candidate-review repair branches, `ensure_rls` owner/tags, and RLS on every
restored public table. It also verified local `postgres` returned to
non-superuser state. A second independent read-only remount verified the
manifest and all five component checksums. The harness removed its disposable
local stack and workdir.

The encrypted artifact, empty mount directory, and all three dedicated Issue
#195 Keychain items were deleted before the private December 24 00:00 IST
retention deadline; absence checks passed. No Production credential was read,
and no Production authentication, backup capture, linked dry run, migration,
hosted write, or identity deletion occurred during the December 23 verification.
Local recovery certification is **PASS**, but Issue #195 remains **NOT READY FOR
PRODUCTION MIGRATION APPROVAL** until a separately authorized linked repair-only
dry run, protected operator window, and rollout approval are recorded. This
source and document change is local and unmerged.

The schema dump still restores the captured `postgres` default function
privileges after existing functions are created. Those defaults do not
retroactively widen `prepare_account_deletion`, whose direct and effective ACLs
are asserted exactly, but every future privileged function must continue to
revoke `PUBLIC`, `anon`, and `authenticated` explicitly. The recovery harness
does not normalize or silently redefine that broader Production contract.

### December 24 dump-transport correction

The December 24 review gate found a narrower defect at the actual dump
subprocess. In pinned Supabase CLI `2.109.1`, `db dump` parses the supplied URL
but its Docker-backed `pg_dump` environment contains only host, port, user,
password, and database. It does not carry `sslmode`, `sslrootcert`, or a minimum
TLS version into the container. This matches the affected behavior described by
upstream CLI issues `#5872` and `#5873`; the harness never uses `--debug`, but
avoiding that flag alone does not repair the dump subprocess.

The corrected harness therefore keeps the reviewed CLI pin as the authoritative
dump-script generator, sanitizes its generator environment, and executes that
exact script through the matching PostgreSQL image pinned by digest
`sha256:80d7b27c3e8d77cfa7226eee9508671796da214781ff15a35b3670d7ad5ee453`.
The controlled subprocess receives the password only through its environment,
mounts the one validated CA read-only, and forces libpq
`sslmode=verify-full`, that exact root certificate, and TLS 1.2 minimum. The
password is absent from the CLI generator, Docker argument vector, repository,
and fixed failure diagnostics. The input validator rejects missing, duplicate,
weaker, or extraneous connection parameters before capture.

Disposable local certificates and PostgreSQL endpoints passed the actual
containerized dump boundary: the correct CA and hostname succeeded; an
untrusted CA, hostname mismatch, and a server limited to TLS 1.1 all failed.
The non-network safety fixture also rejects `sslmode=require`. Protected Linux
CI runs the same endpoint matrix before migration rehearsal. No Production
credential, target, retained artifact, or hosted service participates in these
tests.

The December 24 correction itself executed no Production stage. Its subsequent
repair-only capture, dry run and migration were separately authorized and
completed on December 27–28, as recorded above. The next V16 sequence starts
with a new dated authorization for read-only authentication and encrypted
capture using the merged post-repair profile. Checksums, independent remount,
isolated restore, catalog/ACL/RLS reconciliation and a private retention
decision must pass before a separate linked dry-run authorization. That dry
run must use `--include-all` and list V16 alone. Execution requires another
approval naming the exact artifact, target, operator/window, recovery owner
and abort criteria. No prior authorization or disposed artifact can be reused.

<a id="pr-207-independent-review-corrections"></a>

### Historical PR #207 independent-review corrections

Every database-mutating mode of the V16 integration helper now requires the
existing exact `SKILLMINT_ALLOW_LOCAL_DB_RESET=YES_RESET_LOCAL_SKILLMINT_DB`
guard before connecting to fixed localhost. Unknown, duplicate and extra
execution arguments fail before a connection. Workdir preparation and negative
self-tests do not need database access. This guard grants no hosted authority.

New recovery manifests use format 2 and require exactly one provenance value,
`synthetic` or `production`; missing/unknown values and conflicting legacy
`synthetic_only` markers fail closed. Format 1 is accepted only with explicit
`pre-repair-v15` selection and exact historical history. An unclassified legacy
artifact reports historical recovery, never Production certification. Provenance
is a procedure label, not a cryptographic attestation of origin; checksum/custody,
authorization and independent operator evidence remain mandatory.

All source inventory, counts and deletion-function evidence now run inside one
explicit `REPEATABLE READ READ ONLY` transaction, rolled back on success or
failure. Each before/after inventory has a stable transaction snapshot. The five
logical components still use separate CLI-generated dump processes and do **not**
share an exported PostgreSQL snapshot. An individual `pg_dump` is consistent,
but roles, schema, application/Auth data and migration-history components may
represent different instants. Equal before/after counts, history and function
contracts cannot detect same-count row updates, transient changes or all global
catalog drift. Restoration and checksums do not prove a single-point-in-time
backup. These limits follow PostgreSQL's [transaction modes](https://www.postgresql.org/docs/17/sql-set-transaction.html)
and [pg_dump snapshot behavior](https://www.postgresql.org/docs/17/app-pgdump.html).

Before a real capture, the founder must establish and record a no-write/no-DDL
interval spanning both inventories and all dump components, including provider
jobs and Auth activity. This read-only procedure cannot enforce that interval
or change provider settings. If quiescence cannot be evidenced, stop certification
and obtain a separately reviewed shared-snapshot/consistency procedure; do not
silently certify a concurrent multi-component capture. No such interval or
Production capture has been authorized by PR #207.

<a id="synchronized-recovery-engineering--pending-protected-review"></a>

### Synchronized recovery engineering — merged PR #208

This correction supersedes the historical new-capture mechanism above.
[PR #208](https://github.com/tushar-rawat-22/skillmint-app/pull/208) merged through
protected main as `6349910f18460469b65a5a3fdc487152b5b3347c`, with a tree identical
to reviewed head `a1ddada8637f7435ce226a50f30e5c7345c636ea`. Quality,
migration rehearsal, OAuth, both CodeQL analyzers and Preview passed before
merge; exact-main quality, OAuth, both analyzers and Production `READY` passed
after merge. No unresolved review threads or blocking independent findings
remained. Strict protection and conversation resolution remained enabled; no
bypass or force-push was used. No Production connection or credential access
was made. The December 30 approval must **not** transfer to this procedure.

**Design decision.** Retain the four database dump files and historical restore
ordering rather than introduce a unified archive/restore engine. A unified
`pg_dump` would reduce process count but still excludes global roles and does
not snapshot sequences or external state. New format-3 captures use one
`REPEATABLE READ READ ONLY` exporter, held open while every actual `pg_dump`
imports its validated `--snapshot` argument. Source inventory, counts, migration
history, function/security evidence and catalog reads use that same transaction.
The CLI remains `2.109.1`; it generates scripts only. The existing digest-pinned
dump image enforces `verify-full`, the trusted CA and TLS 1.2 minimum. An argv
guard checks the effective `pg_dump` invocation, not merely wrapper flags.
Children run asynchronously; exporter loss/deadline cancels the child and
removes its incomplete component. No manifest is published for an incomplete
capture. Capture has a ten-minute bound, separate statement/lock bounds and an
authorization cutoff that reserves the final 30 minutes for cleanup.

**Transactional data and DDL.** Relation names are probed in a separate read-only
transaction. The exporter obtains bounded `ACCESS SHARE ... NOWAIT` locks before
its first snapshot-bearing query, checks relation inventory again, then exports.
This ordering avoids the pre-lock `TRUNCATE`/rewrite snapshot race. Locks prevent
truncation, rewriting and dropping of captured relations while ordinary DML,
including Auth row activity, may continue. PostgreSQL catalog/internal lookup
behavior still prevents an unconditional concurrent-DDL guarantee. Independent
operator evidence of **no schema/function/role/membership/GRANT/REVOKE/default-
privilege DDL across all components, including provider jobs**, remains required.
Before/after catalog hashes are drift tripwires, not proof against transient
DDL. The post-capture observer uses its own explicit repeatable-read read-only
transaction: it must see a fresh view rather than import the captured snapshot.
A signed window or an evidence-reference string alone does not establish
that freeze. If it cannot be evidenced, certification remains BLOCKED.

**Global roles.** `pg_dumpall` has no shared-snapshot option. Format 3 therefore
does not dump or recreate global roles: `roles.sql` explicitly records that it
is a no-op, not a global backup. Only the exact reviewed PostgreSQL/Supabase
role-name allowlist is accepted. Attributes, role configuration, database-role
settings and membership edges (grantor plus ADMIN/INHERIT/SET options) are read
from the snapshot and must exactly match the isolated provider baseline after
restore. Custom roles, custom prefixed roles or any baseline divergence fail
closed. There is no silent membership/privilege normalization. Legacy manifests
retain their original role-file restoration; their success is labeled historical,
not new synchronized Production certification.

**Sequences.** Sequence state is not MVCC data. Managed Auth and provider fixtures
contain owned sequences even though application IDs are UUIDs. New captures
support only a single owned integer column, ascending increment 1, start/minimum
1 and no cycle, with headroom below both sequence and column limits. Live
`setval` output is removed only outside COPY blocks and only for inventoried
sequences. Restore reconstructs the allocator from the **snapshot row maximum**
(empty table: value 1, not yet called). Unsupported/unowned/exhausted sequences
fail closed. This guarantees the next recovered allocator value does not collide
with recovered rows; it does **not** preserve historical gaps, live allocator
state or IDs previously observed by external systems/deleted rows. It is not a
full-cluster point-in-time guarantee. Any workflow requiring those properties
needs a separate reviewed recovery design before certification.

**Catalog and external scope.** Capture/restore compares counts for every included
ordinary/partitioned relation, exact history and the repaired deletion contract,
plus schemas/types, relation and column ACLs, owners, RLS/policies, defaults,
functions, constraints, indexes and triggers in the included data schemas.
Provider-managed Auth/Storage schema definitions are supplied by the pinned local
baseline; any incompatibility fails rather than silently certifying a partial
recovery. The existing two precisely checked Auth-column compatibility additions
and exact `ensure_rls` reconstruction remain. Large objects are unsupported and
their presence fails capture before any dump. Storage metadata is database state;
object bytes, vector-table exclusions, hosted Auth/provider settings, passwords,
secrets, external queues/actions, Edge Functions, DNS and application hosting
are **not** recovered. Restored Auth rows are not proof that email, OAuth,
sessions or external delivery operate. Restored job metadata must never be run
against real endpoints during a drill. Full-service recovery remains unproved.

**Restore worker containment.** Database-only startup does not stop extension
workers. Before any backup SQL is loaded, the harness verifies the newly created
container's exact project label, sets `max_worker_processes=0` only in that
disposable database, restarts it, and checks the effective value and a strict
core-process allowlist. It rechecks after restoration. Both historical and new
profiles receive this protection. A committed synthetic one-second cron job and
HTTP request must remain unexecuted; exact canary IDs/objects are removed and
catalog/roles/counts must return to the pre-canary baseline. The net allocator
is later reconstructed from the source snapshot, not the canary's advance.

Independent pinned-image testing observed zero cron effects, one retained
request, zero responses and zero requests at the controlled endpoint. An internal
Docker network blocked the controlled external/host probes but made the current
Mac host-PostgreSQL transport unreachable, so it is not substituted silently.
Worker suppression is **not general network-egress isolation**: ordinary bridge
host/gateway access remains possible. Only trusted, reviewed dump SQL may be
restored; arbitrary SQL or synchronous external-call containment is not certified.
If broader isolation is required, stop for a separately reviewed transport design.
See PostgreSQL [worker limits](https://www.postgresql.org/docs/17/runtime-config-resource.html)
and Docker [internal networks](https://docs.docker.com/reference/cli/docker/network/create/).

Final restore PASS is emitted only after successful shutdown and verified
absence of the exact disposable project's labeled containers, volumes and
networks. A stop/inspection failure retains the workdir for supervised custody
resolution and fails the drill; unrelated resources are never removed.

Independent review also found that deriving catalog namespaces from relations
omitted function/type-only and empty schemas. Catalog scope now comes directly
from the included namespaces. Synthetic fixtures check their owners and ACLs,
reject undetected schema/function/type ACL drift, and restore a relationless
schema through the actual snapshot-bound dump subprocess. Fixed local Supabase
ports are reserved before random-port transport fixtures; unexpected listeners
fail with read-only diagnostics rather than being killed or ignored.

Official basis: PostgreSQL [exported snapshots](https://www.postgresql.org/docs/17/functions-admin.html#FUNCTIONS-SNAPSHOT-SYNCHRONIZATION),
[pg_dump](https://www.postgresql.org/docs/17/app-pgdump.html),
[MVCC DDL caveats](https://www.postgresql.org/docs/17/mvcc-caveats.html),
[sequence isolation limits](https://www.postgresql.org/docs/17/transaction-iso.html)
and [global objects](https://www.postgresql.org/docs/17/app-pg-dumpall.html);
Supabase [backup/restore boundaries](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore).

**Local engineering evidence (December 29–30).** The strict-TLS concurrent fixture
passed same-count updates, snapshot import into the actual dump subprocess,
non-empty isolated data restoration and next-allocator verification. Truncate/
rewrite lock failures, new-table/column-ACL/role drift, custom and prefixed roles,
unsafe/unowned sequences, large objects, expired/invalid snapshots, exporter
interruption, timeout/cancellation and incomplete-capture paths are exercised.
Wrong CA, hostname mismatch and TLS 1.1-only endpoints remain rejected.

The first Linux CI transport attempt failed with suppressed subprocess output.
Synthetic-only guarded diagnostics were added; Production errors remain private.
A controlled initialization handshake independently demonstrated that
the old Unix-socket `pg_isready` probe accepted the image's temporary init server
before TCP was available. The corrected probe requires TCP and the fixture
asserts that the misleading Unix-only phase was observed before releasing init.
No timing-dependent sleep window can hide the phase. This fixes a real
readiness race without extending timeouts. The original CI failure's exact cause
cannot be conclusively attributed because that attempt did not retain stderr.
The subsequent Linux run passed transport, all migration/security rehearsals and
the synchronized export, then failed in restoration. A disposable Linux socket
test demonstrated `/dev/stdin` reopening fails with `ENXIO`; Node child-process
stdin is not a reopenable Unix pipe. Restoration now uses PostgreSQL's supported
`psql --file -` interface, preserving transaction ordering without reopening
stdin. Guarded format-3 synthetic CI diagnostics expose fixture failures only;
Production output remains suppressed. Partial startup is also cleaned up under
the unique disposable project even if `supabase start` fails.

The complete five-component format-3 post-repair synthetic export/restoration
passed exact 17-version history, counts, all collected catalog/owner/ACL/RLS
evidence, provider roles/memberships/settings, allocator reconstruction and the
Issue #195 repaired deletion contract. The expanded comparison initially caught
real local restore-role default-table-privilege leakage. Format 3 now clears
only that isolated restore context before creating application tables; the dump
then reinstates the exact source default privileges and the full comparison must
pass. Historical restoration is unchanged. PostgreSQL also reparsed the frozen
V5 build-ID CHECK into a flattened AND tree; exactly those two literal equivalent
renderings are canonicalized, while any changed check fails. No generalized
constraint stripping or ACL normalization masks a difference.

Independent read-only review found no remaining blocking code findings.
Both recovery profile self-tests, all three migration drift scenarios, the local
post-repair V16-only inventory/replay/rollback, 10 OAuth, 9 account-deletion,
16 Proof Brief and 23 recruiter-evidence database checks passed. Lock rehearsal
measured 4509 ms clean replay, 2728 ms bounded contention failure and 1357 ms
recovery. Lint/build and dependency audits passed (one pre-existing dashboard
lint warning; zero audit vulnerabilities). These are **local synthetic** results;
the exact-head protected CI subsequently passed. They are not a Production
backup, certification or V16 approval. Temporary local-state guards correctly
failed while CLI `.temp`/`.branches` existed; cleanup must precede final secret
and rollout-foundation verification rather than weakening those guards.

**Revised unsigned authorization proposal.** After independent review and green
exact-head CI, obtain fresh founder approval naming the merged commit and the
digest of `[SHA256(harness), SHA256(recovery-snapshot.mjs)]` encoded as compact
JSON. No existing window or credential transfers. Approval must explicitly
accept the bounded sequence/provider/external scope and independently evidenced
DDL/role freeze, plus the trusted-SQL/worker-suppression boundary above. Create a
fresh private owner-only authority JSON outside Git:
`scope: synchronized-recovery-only`, `procedure_sha256`, named `operator` and
`recovery_owner`, ISO `start`/`end`/`retention_deadline` and
`ddl_role_freeze_evidence` referencing the reviewed evidence. The harness checks
these fields before authentication; it does not authenticate an approval or prove
its evidence true. Founder supervision and policy review remain mandatory.

Retain the conservative **150-minute** budget below: 15 prerequisites/helper,
20 inventory/capture, 10 integrity/remount, 30 restore, 30 reconciliation,
15 disposition and final 30 failure/cleanup reserve. Stop new work at minute
120; do not initiate capture with less than ten minutes before that cutoff.
Retention is the earliest newly signed deadline, capture commencement plus
24 hours or mandatory repository disposition. Keep only a certified encrypted
artifact and its dedicated key; remove the database credential and disposable
environment after use. Fresh hidden password-only Keychain entry, encrypted
owner-only storage, FileVault, checksums and independent read-only remount remain
mandatory. No linked dry run, migration or provider change is authorized here.

### DDL and role-freeze evidence investigation — December 30

**Verdict: BLOCKED, not evidence of a detected Production change.** Read-only
review of repository deployment controls and official provider documentation
does not establish complete audit coverage for this project's privileged actors.
Reviewed workflows contain no hosted migration execution; local rehearsal does
not prove that Dashboard users, other SQL clients or provider jobs make no DDL.
The `ensure_rls` event trigger enforces RLS on selected table creation events;
it is not a DDL/role audit. Snapshot locks and before/after hashes are necessary
tripwires, not proof against transient changes across the full capture interval.

Supabase [Platform Audit Logs](https://supabase.com/docs/guides/security/platform-audit-logs)
cover member Dashboard/API activity and require Team/Enterprise; they do not
alone establish all SQL/provider activity. [Auth audit logs](https://supabase.com/docs/guides/auth/audit-logs)
record authentication events, not a complete schema/role freeze.
[pgAudit](https://supabase.com/docs/guides/database/extensions/pgaudit) has distinct
DDL and ROLE classes, but this project's effective per-actor configuration,
coverage, retention, filtering and ingestion completeness were not inspected.
PostgreSQL [event triggers](https://www.postgresql.org/docs/17/event-trigger-definition.html)
do not cover shared objects such as global roles. Current provider health is
not a maintenance freeze or a future no-DDL guarantee.

Before certification, the founder must privately supply existing, redacted
coverage evidence or separately authorize read-only discovery: actor inventory
(including provider jobs), effective DDL/ROLE audit coverage, retained complete
logs including ingestion delay/filtering, deployment/Dashboard/direct-SQL
controls and provider maintenance scope. Evidence must cover the relation probe
through final observer, plus audit ingestion delay. A signed assertion, reference
string, matching row counts or point-in-time activity list is insufficient.
If coverage is absent or incomplete, stop; do not enable logging, change settings,
purchase a plan or manufacture retrospective evidence under this authority.

### Authorized metadata discovery and conditional freeze monitor — December 30

Founder-authorized provider access independently identified `skillmint-beta`
as `ACTIVE_HEALTHY` in `ap-northeast-1`. Metadata queries used explicit
`REPEATABLE READ READ ONLY` transactions ending in `ROLLBACK`; the effective
transaction flag was `on`. No application records, password/secret settings,
statement text or raw log events were read. No new credential was created.
This discovery is not capture authorization and does not refresh migration or
deletion acceptance evidence from December 28.

| Verified metadata | Observation and limit |
| --- | --- |
| Audit defaults | `pgaudit` library preloaded, `pgaudit.log=none`; extension not installed in this database. Preloading is not active audit coverage. |
| Statement logging | Connection reports `log_statement=ddl`; managed admin, Auth-admin and Storage-admin roles have explicit `none` overrides. No audit override was found that closes these gaps. |
| Connection visibility | Connection/disconnection logging is off. A role catalog cannot identify every human/API-token holder or active session override. |
| Privileged actors | Provider superuser, `postgres`, dashboard authority, managed Auth/Storage role creators, replication/ETL and CLI delegation are present. Role attributes/memberships were inspected, not passwords or actor identities. |
| Background activity | `pg_cron` launcher and `pg_net` worker visible; `cron.job` catalog absent. This does not prove provider jobs or maintenance are absent. |
| Log availability probe | Aggregate sources only, December 30 `15:00–16:00 UTC`: no Postgres source returned. This is not proof of no database activity or a latency/retention measurement. |
| Retention / ingestion / filtering | Project-specific retention, Log Volume Control, complete delivery and maximum delay remain unverified through available metadata tools. |
| Maintenance / controls | Public status reports operational; no project-specific future freeze assurance obtained. Repository protections constrain reviewed Git changes, not all provider/SQL actors. |

**Definitive decision: recovery certification remains BLOCKED.** Missing DDL/ROLE
coverage is now demonstrated, rather than merely an uninspected setting. No
logging activation, role change, restart, connection termination or provider
setting change was made. No retrospective audit trail can be manufactured.

The following monitor is **conditional**, not approved for execution or sufficient
under today's coverage. Before a future window, obtain a complete actor/control
inventory and provider-backed evidence covering managed jobs/maintenance; verify
existing DDL/ROLE coverage for every actor, retention beyond the entire window,
all ingestion/filter paths and a defensible maximum ingestion delay. Approve
sanitized class/actor/time aggregates only, with raw sensitive logs retained
privately by the authorized owner. If any required source or delay bound is
unknown, stop before authentication/capture.

At window start, record exact commit/digest/target and configuration evidence in
a read-only transaction; establish a founder-controlled repository/Dashboard/
direct-client change freeze and its accountable owners. Start monitoring before
the relation probe. Review class-level DDL/ROLE aggregates and pipeline health
through the final observer **plus the verified ingestion-delay bound**. Any DDL,
role/membership/privilege change, configuration drift, missing interval/source,
maintenance overlap or delivery gap invalidates certification. Before/after
catalog/role checks remain additional tripwires, never substitutes for coverage.
Reserve cleanup time and do not extend authorization to wait out ingestion.

The smallest zero-cost next step is a private founder/provider evidence request:
obtain written scope of existing privileged audit coverage and managed-job/
maintenance controls for the proposed window, plus Dashboard metadata for
retention and filtering. No hosted implementation is authorized by that request.
If that cannot close the gaps, there is **no demonstrated no-change zero-cost
certification path**. A narrowly scoped future logging/control design would need
separate approval, provider support, privacy review and evidence of zero cost;
do not silently enable broad statement logging or downgrade certification.

<a id="fresh-recovery-only-authorization-proposal--unsigned-and-blocked"></a>

### Proposed window fields — unsigned and blocked

This is not permission to authenticate. It requires accepted freeze evidence
above and a new explicit founder decision. The earlier December 30 authorization
does not transfer. No current artifact, credential or retention clock is claimed.

| Bound | Proposed value |
| --- | --- |
| Reviewed procedure commit | `0ba75d0d6d8bfcd19a68ada7d2c77305035fd933` (PR #210; procedure bytes unchanged from PR #208) |
| Harness SHA-256 | `f52076345af90a1e48f877683583e0e49afb3baed9e31954675c426a23e4f7fd` |
| Snapshot module SHA-256 | `267902a2e05da5e7c352bc523f991f617ef94b78dd17600f4ecf1c8c0d4cdd7c` |
| Procedure digest | `ad895a0df208577b325bfa9cff07e285a00071ad51b2de1afb22ae480e23cfdf` |
| Proposed 150-minute window | December 31, 2026, 10:00 AM–12:30 PM IST (`04:30–07:00 UTC`) |
| Stop new work / final reserve | 12:00 PM IST / 12:00–12:30 PM IST |
| Hard retention ceiling | January 1, 2027, 10:00 AM IST; earlier of capture start +24 hours or mandatory policy disposition |
| Founder, operator, recovery owner | Tushar Rawat, assisted by Codex under direct supervision |

The digest is SHA-256 of the compact JSON array containing the two file hashes
in table order. Recompute from the reviewed commit before use; any procedure
change invalidates this proposal. Plan 15 minutes prerequisites/helper, 20
inventory/capture, 10 integrity/remount, 30 restore, 30 reconciliation, 15
disposition and 30 failure/cleanup reserve. Do not start capture after 11:50 AM
IST or any work after its applicable cutoff. A missed window requires new approval.

Proposed scope: read-only authentication/inventory of exact `skillmint-beta`,
one fresh encrypted capture, independent checksum/read-only remount and one
isolated `post-repair-v15` restoration. Require exactly 17 history versions,
repair `20261210171711` once, V16 absent, exact migration hashes, source snapshot,
catalog/ownership/effective ACL/RLS/role checks and the repaired deletion contract.
Accept only the explicitly bounded sequence, external-state and trusted-SQL
limitations above. Preserve CLI `2.109.1`, verified CA/hostname, `verify-full`,
TLS 1.2 minimum, FileVault, capacity and owner-only encrypted custody checks.

Only after evidence and approval, validate a new window-specific hidden
password-only Keychain helper using synthetic round-trip/long-password tests.
Keep non-secret connection parameters separate; never put passwords in argv,
history, logs or repository files. Provide the exact helper command then, not
an expired path now. Remove the database credential and disposable environment
after use; retain only a certified encrypted artifact and its dedicated key
until the earliest authorized deadline, then verify exact-artifact disposition.
No linked dry run, hosted write, migration, real deletion, provider change,
signup activation, spending or expired credential/artifact reuse is included.

### January 1 recovery alternative — design only

Independent review confirms that application/API writer restrictions, a Git
freeze and matching before/after hashes cannot exclude transient managed-role
DDL/ROLE changes. Do not repeat the completed metadata investigation or certify
the current full recovery gate from partial evidence. SU-621959 has no substantive
provider response per founder evidence. All December proposals are expired.

The full-scope path remains provider-backed actor/job/maintenance coverage or a
provider-supported coherent physical recovery path, neither established as
available at zero cost. No logging change, upgrade or provider operation is
authorized by this design.

A separately reviewed zero-cost local engineering alternative is a **new bounded
application-recovery profile**, never a silent relaxation of the default. First
define a closed dependency inventory of app tables, types, functions, ownership,
effective ACLs/RLS and the exact 17-version history. Acquire table locks before
exporting the shared read-only snapshot; reject hidden/unsupported dependencies,
foreign/unlogged objects and unsupported sequence behavior. Restore reviewed
definitions into a disposable local scope and reconcile actual row-content
digests, counts and security contracts. A minimal identity-reference projection
for synthetic local Auth stubs needs privacy/dependency review; never capture
credentials or permit stubs to escape into Production.

This profile would explicitly exclude provider/global-role historical state,
Auth service restoration, jobs, external Storage bytes and provider configuration.
Its guarantee is application-data recovery under reviewed definitions, not a
database-wide freeze, full-service recovery or automatic V16 eligibility.
Adversarial local proof must cover transient grant/function changes followed by
reversion, table rewrite/discovery races, hidden dependencies, same-count updates,
snapshot loss/timeouts, TLS failure, sequence advancement and Auth-stub escape.
Unobservable provider changes stay limitations, never PASS evidence.

**Decision required:** separately approve this precise reduced guarantee and
local prototype before implementation. After protected review and local proof,
fresh capture authorization must name the new profile and limitations. Changing
the existing V16 recovery policy requires separate explicit approval; until then
V16 recovery certification remains BLOCKED. No UI-only scope restriction can
close the direct anonymous/authenticated sharing RPC boundary.

### Historical proposed V16 recovery-only authorization — unsigned

This is a proposal for a **new** founder decision, not executable authority.
No credential helper or Keychain item is created by this proposal.

- Founder/operator/recovery owner: Tushar Rawat, assisted by Codex under direct
  supervision. Target: existing `skillmint-beta`, exact project/pooler identity
  reverified privately; expected 17 history versions with the repair once and
  V16 absent. Pin the newly merged harness SHA and Supabase CLI `2.109.1`.
- Scope: read-only authentication/inventory, one fresh encrypted logical
  capture, independent read-only remount, one isolated local restore and full
  catalog/history/ownership/effective ACL/RLS/deletion-contract reconciliation.
  No linked dry run, hosted SQL write, migration, real deletion, signup/provider
  change, additional spend or reuse of expired credentials/artifacts.
- Founder supplies an explicit future date, start/end timestamps in IST,
  earliest applicable private retention deadline and the quiescence evidence
  above. Abort on target/history/hash/TLS/auth/capacity/custody/checksum/catalog
  mismatch or expiry. Do not retry an unchanged authentication/substantive
  failure. Keep all data and credentials on the founder's Mac.

Reserve **150 minutes**, not the sub-second historical SQL replay time:

| Relative interval | Budget | Activity |
| --- | ---: | --- |
| T+0–15 min | 15 min | Local integrity, FileVault, disk/Docker and synthetic storage/helper validation; no hosted authentication |
| T+15–35 min | 20 min | Authorized target/history evidence and five-component encrypted capture |
| T+35–45 min | 10 min | Component/image checksums, unmount and independent read-only remount |
| T+45–75 min | 30 min | Disposable restore startup and fail-fast restoration |
| T+75–105 min | 30 min | Catalog, counts, security, migration and Issue #195 object reconciliation |
| T+105–120 min | 15 min | Remove disposable restore data and credential/helper material; unmount artifact |
| T+120–150 min | 30 min | Failure/cleanup reserve; no new capture or next-stage rollout |

Example only: 20:30–23:00 IST on a founder-selected date, with authentication
no earlier than 20:45. These are conservative planning allowances, not measured
capture/RTO guarantees. Recalculate from fresh component sizes and available
disk before approval; reserve image capacity, two logical-copy equivalents,
Docker working space and at least 5 GiB remaining system headroom. A budget
overrun stops the attempt instead of consuming cleanup time.

Retain a certified image only until the earliest of the signed deadline,
capture-start +24 hours, or an earlier mandatory policy disposition. Record exact
private paths/checksums, custody, owner, deadline and absence-verification plan
outside Git. On cancellation or successful final postflight, apply the approved
disposition immediately; an incident needs a separate retention decision before
expiry, never a retroactive waiver. Dedicated database credentials expire with
this session and are removed even if the unmounted image remains eligible.

If certification passes and retention permits, **separate** future proposals
may reserve 45 minutes for a read-only V16-only linked dry run, then 60 minutes
for a separately approved migration/postflight, plus 30 minutes for disposition.
For the example, next-day 17:30–18:15 / 18:30–19:30 / 19:30–20:00 leaves at
least 45 minutes before a 20:45 earliest retention cutoff. Recompute against the
actual capture start/deadline, current history and drift; no stage inherits
authorization, and no migration starts without sufficient postflight time.

#### Fresh private credential-helper specification

Prepare only after that dated authorization: a new owner-only external workdir
and unique window-scoped Keychain service/account (never reuse Issue #195
credentials). Verify helper source/checksum before use. A template-only hidden
prompt must first validate the passwordless target parameters/approved Dashboard
placeholder (decode the placeholder exactly once), exact project username,
official IPv4 Session pooler, port 5432 and `/postgres`. Add only the official
trusted CA with `verify-full` and minimum TLS 1.2. Report component names only.

Then read the existing database password separately from `/dev/tty` with echo
disabled and restoration of terminal state on every exit/signal. Use the
reviewed native Security-framework generic-password API, preserving exact UTF-8
bytes and removing only the prompt's final line terminator, not whitespace or
Unicode. Reject empty input. Never put passwords in shell history, arguments,
clipboard output, URLs, logs, unencrypted files or repository content. Reject
duplicate items; validate a fresh replacement's exact read-back before any
approved old-item disposition. No `security -w` 128-byte prompt, `-A`, `-T`,
broad ACLs or password reset. Test dedicated synthetic items first (>128 bytes,
reserved/Unicode/whitespace values, incorrect value, duplicate and cancellation)
and verify their removal without inspecting unrelated items.

The launcher retrieves only the dedicated password into process memory and the
reviewed child environment, separates non-secret connection parameters, suppresses
sensitive child output and disables shell tracing/core dumps. Preserve the
validated AES-256 image-key normalization procedure, owner-only encrypted storage,
FileVault, wrong-key rejection and independent read-only remount. Record only
sanitized pass/fail evidence. Provide exact Terminal commands only after a fresh
helper exists and has passed these tests; this specification is not a command
to authenticate now.
