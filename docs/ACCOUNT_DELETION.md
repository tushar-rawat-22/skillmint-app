# Account Deletion

**December 29 closure:** [Issue #195](https://github.com/tushar-rawat-22/skillmint-app/issues/195#issuecomment-8176704136)
is closed after the repair's bounded acceptance and the protected PR #206 merge
at `ff61db743534e439b3265fe249a397ff6ccb7326`. Post-merge CI, OAuth and CodeQL
passed, and Production deployment provenance matches that SHA. The December 28
rollout/postflight below is completed evidence; references to then-pending
review describe that dated checkpoint. Broader real account-deletion journeys
and launch acceptance remain under #130.

Future recovery uses the default `post-repair-v15` profile in
`scripts/production-logical-recovery-drill.mjs`: exactly 17 migration versions,
V16 absent, and the complete repaired deletion-function body, signature,
ownership, search path and effective execute privileges. The explicit
`--recovery-profile pre-repair-v15` option preserves historical restoration
coverage and cannot be used for a new capture. Historical manifests cannot
silently satisfy the current profile. V16 still requires fresh recovery
certification and separate founder approval.

> **Engineering status (July 13, 2026): CLOSED AND FROZEN.** The complete route, RLS, Auth, stale-token, concurrency, export, and cleanup lifecycle passed on the explicitly authorized isolated Supabase test project. Production was not contacted and production rollout remains pending.

> **Phase 1A local extension (July 28, 2026): VERIFIED LOCALLY.** The V8 preparation result now includes the internal `active_resume_selections_deleted` count and exact absence verification. Clean local replay and transactional lifecycle probes passed; no hosted or Production account was touched.

> **Auth convergence repair (November 12, 2026): VERIFIED WITH ISOLATED MOCKS.** A regression reproduced that an accepted provider deletion could be reported as success without a final identity lookup. The server now requires the same bounded provider-confirmed 404-plus-null absence result after every deletion response. This is deterministic engineering evidence, not a Production account-deletion claim.

> **Issue #195 Production repair (December 28, 2026): APPLIED AND VERIFIED.** The forward migration `20261210171711_restore_v11_account_deletion_cleanup.sql` restores only the two V11 recruiter-table cleanup and `verified_absent` branches omitted by V14. Its SHA-256 is `ca0343893b9999bac1fec4386682e10d7afdc2dee2561fd510705e5ee3218b74`. The immediate linked dry run listed that repair alone; pinned Supabase CLI `2.109.1` then applied it through the legitimate migration mechanism. Production history contains 17 entries with the repair once and V16 absent. Rollback-contained postflight passed the frozen function security contract, V14 lifecycle logic, restored cleanup/verification branches, RLS, Account A/B isolation, retry and partial-failure behavior, and zero synthetic residue. No real identity was deleted. Issue #195 remains open pending review of this unmerged evidence update and final acceptance.

`POST /api/account/delete` accepts only bounded JSON containing exact `DELETE MY ACCOUNT`. It rejects unexpected fields and client identity authority (`userId`, `user_id`, email, owner, or account fields). It derives the account from the provider-validated Bearer session, requires a present allowed Origin, and returns fixed no-store responses without provider errors, identifiers, or table names.

SkillMint currently supports email/password authentication. The browser sends the current password directly to Supabase `signInWithPassword`; it never enters the SkillMint request, URL, or browser storage. The route requires the validated provider identity and a signed detailed password AMR event no older than 600 seconds. Token issuance, refresh, confirmation text, and client timestamps are not reauthentication evidence. OAuth/social and malformed AMR evidence fail closed.

The ordered server sequence is: service-role database preparation for the server-derived account; an explicit verified no-op Storage stage because the repository has no Supabase Storage caller; then `deleteUser(id, false)` for explicit hard Auth deletion. `prepare_account_deletion(target_user_id uuid)` is `SECURITY DEFINER`, service-role-only, owner `postgres`, and uses a safe search path. Browser-authenticated clients cannot execute it. It explicitly removes and counts the account's zero-or-one `active_resume_selections` row before removing and verifying absence across `profiles`, `resume_analyses`, `job_matches`, `career_snapshots`, and account-owned `beta_feedback`. The count remains an internal server validation field and is never exposed by the generic HTTP response. No partial failure reports success.

Cross-process convergence is bounded and does not retry deletion. The route calls `deleteUser(id, false)` once, then a server-only helper makes at most three `getUserById` verification lookups at 0, 50, and 100 ms regardless of whether the provider accepted or rejected the delete request. Only the provider’s 404 plus a null user is treated as deleted. Any present user, non-404 error, malformed result, or thrown lookup remains a truthful generic failure. The maximum explicit added wait is 150 ms. The repair is confined to `src/lib/accountDeletion/authDeletionConvergence.ts` and `scripts/block-5-3-fixtures.mjs`; the route and public response contract are unchanged.

Every browser table policy also requires `is_active_skillmint_user()`, so an absent or soft-deleted Auth identity is inactive even if an old JWT reaches PostgREST. The isolated live run proved anonymous denial, the exact positive/negative operation matrix, bidirectional Account A/B isolation, ownership-transfer denial, stale-token read/write/RPC denial, refresh failure after hard deletion, and concurrent-write containment.

The final two-process repaired-runtime race returned two equivalent safe HTTP 200 successes, left no owned rows or Auth identity, denied all six stale-access operations and refresh reuse, made a later retry safely return 401 `not_authenticated`, and finished at independent exact zero. Production contact and credential exposure were both zero.

The applied V10 forward migration extends both database cleanup functions to
remove `proof_briefs` and `account_personas` and verify their absence. It keeps
the frozen saved-report and account-preparation return signatures unchanged, so
the protected HTTP contract and generic response do not expose new table names
or counts.

The applied V11 migration adds recruiter role maps and candidate evidence
reviews to the protected cleanup and absence checks. Reviews also disappear
when their related Proof Brief is deleted. Removing a recruiter-owned role map
only clears the internal reference, so feedback already delivered to a
candidate remains candidate-controlled. The frozen public deletion response and
count fields do not change.

The later applied V14 migration replaced `prepare_account_deletion(uuid)` to add
`candidate_job_lifecycle`, but omitted the two V11 recruiter tables from its
explicit cleanup and `verified_absent` predicate. Both tables still reference
`auth.users(id)` with `ON DELETE CASCADE`, so confirmed hard Auth deletion is
expected to remove them. The pre-Auth preparation result nevertheless no longer
attests to their absence, and an Auth-stage failure can leave recruiter-owned
rows after other account data was removed. Restoring that explicit preparation
coverage required the separately reviewed forward migration and December 28
Production authorization; the November 12 Auth convergence repair did not
change the database function.

The Issue #195 repair preserves the existing function signature, owner
`postgres`, `SECURITY DEFINER`, `search_path=pg_catalog`, service-role-only
execution, generic HTTP response, Auth ordering, and all existing V14 cleanup.
The regression first reinstalls the exact V14 function in isolated local
Supabase and proves that it can return `verified_absent=true` while a target
recruiter row remains after simulated Auth-stage failure. The repaired function
then proves recruiter/candidate and Account A/B isolation, candidate-controlled
feedback retention with a cleared internal recruiter reference, partial-state
recovery, idempotent retry, concurrent convergence, and fail-closed verification
when a synthetic trigger suppresses recruiter-row deletion. These are synthetic
database results, not a real-user or Production deletion result.

The migration was created by the pinned Supabase CLI and is ordered after the
still-pending V16 migration `20261013184117_proof_brief_share_expiry.sql`.
The December 28 manifest-generated operator workdir excluded V16 and applied
only the repair after the linked dry run listed exactly that file. V16 is now
the earlier missing migration and remains unauthorized. A future V16 rollout
requires its own reviewed `--include-all` inventory/dry run, fresh recovery
evidence, and separate founder approval. No further remote push,
migration-history repair, user deletion, or backfill is authorized by this
document.

The safe sequencing design below is the historical procedure executed on
December 28; it no longer authorizes or prepares another Production repair. First merge only
an exact, green reviewed repair commit; merge performs no database action. The
manifest-driven `scripts/account-deletion-repair-rollout-rehearsal.mjs` then
creates a mode-`0700` disposable workdir outside every Git worktree. It copies
the pinned configuration, all sixteen already-applied migration files, and the
repair, hash-checks every source/migration pair, and fails if V16, roles, seeds,
environment files, credentials, or another pending migration appears. Its
generated operator manifest records exactly one pending version and V16 as
excluded.

The protected Linux rehearsal resets only its isolated local Supabase database
to `20260912001400`, runs pinned CLI `2.109.1` with `db push --dry-run --local`,
and must list exactly `20261210171711_restore_v11_account_deletion_cleanup.sql`.
It then runs the database regression before V16 is present, proving that the
repair's required tables and function contract exist through V14. This is the
safe isolated proof; it is not a hosted dry run or application.

For the authorized December 28 Production preflight, the named operator created a
fresh path with `node scripts/account-deletion-repair-rollout-rehearsal.mjs
--prepare <absolute-nonexistent-path>`, verify `operator-manifest.json`, and use
only pinned CLI `2.109.1`. After a fresh read-only target/history/catalog check,
the operator may add local link metadata for that verified project with
`supabase link --project-ref <verified-project-ref> --workdir
<disposable-workdir>`. No credential or environment file may be copied into the
workdir. `supabase migration list --linked --workdir <disposable-workdir>` must
show Production through V15. The final non-mutating command is `supabase db push --dry-run --linked --workdir <disposable-workdir>`; the dry run must list exactly
`20261210171711_restore_v11_account_deletion_cleanup.sql` and no seed, role,
vault change, or other migration. Otherwise stop and destroy the disposable
workdir. That completed dry-run evidence authorized nothing beyond the
separately dated founder execution approval.

The later dated founder approval named that exact commit, migration hash,
target, operator, window, abort thresholds, and recovery owner, and authorized
the same pinned CLI and unchanged disposable workdir to apply the repair. Immediate
postflight must verify migration history, function body/signature, owner,
`SECURITY DEFINER`, `search_path`, service-role-only execute ACL, Account A/B
isolation, recruiter/candidate ownership, retry convergence, and zero durable
synthetic rows. V16 remains absent and unauthorized. Because it would then be
an earlier missing migration, any future V16 rollout requires its own reviewed
`--include-all` dry run that lists only V16, fresh evidence, and separate founder
approval. Any V16 plan must be rehearsed in an isolated clone before Production;
this repair approval does not authorize it.

Recovery is forward-only. Before an authorized apply, capture the installed
function definition, owner, configuration, ACLs, and migration history. A
statement failure rolls the transaction back. If postflight catalog or
behavior checks fail after commit, stop account-deletion operations and ship a
new reviewed corrective migration restoring the captured definition; do not
edit V11, V14, or this migration and do not falsify migration history. Use the
verified logical restore only for wider database damage under a separately
approved incident procedure. Because the repair performs no backfill and adds
no schema objects, rollback is expected to concern the function definition
only.

The recovery harness certified the exact pre-repair V1–V15 history, fourteen
ordinary `public` tables, RLS, event-trigger contract, row-count parity, and the
pre-repair V14 account-deletion function/ACL contract from the December 27
encrypted capture. Independent read-only remount, checksums, isolated restore,
catalog reconciliation, ownership, ACL, RLS, and Issue #195 object checks
passed. Immediately before deletion on December 28, the encrypted artifact was
unmounted, owner-only, and matched its private recorded checksum. After the
repair postflight passed, the artifact, dedicated image key, database password,
helpers, operator workdir, and link metadata were deleted and verified absent
under the approved retention procedure. A future schema rollout requires a new
capture and certification; this disposed checkpoint cannot be reused.

After confirmed server success the Trust Center removes only the captured owner’s browser partitions, preserves anonymous/other-account/global data, and does not let late Account A completion sign out Account B.

Accepted limits remain: the rollback-contained Production postflight is not a
real-user deletion acceptance; provider backup/log erasure and complete
infrastructure-wide deletion were not proved; legal review is pending; the
privacy/support contact is not externally verified; and broader operational
ownership remains pending.
