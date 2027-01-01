# SkillMint Project Status

**Last updated:** January 1, 2027 (local launch evidence; historical checkpoints retained)

**January 1 release checkpoint:** PR #211 merged through protected squash as
`70c8158eca9bccc36ab53f266b6c84670200ff2a` after fresh exact-head checks and
independent review. Post-merge OAuth, both CodeQL analyzers and exact-SHA
Production deployment `dpl_5GQubGpvJMZSfPJzzPTYb5sbcbqW` passed/are READY.
Main quality failed at the development js-yaml audit, before browser tests;
the narrow correction subsequently passed fresh protected checks and independent
review and merged through [PR #212](https://github.com/tushar-rawat-22/skillmint-app/pull/212)
as `2de8f29a8332ec7d09d827a78fc58c395e464fdd`. Post-merge OAuth, both CodeQL
analyzers and exact-SHA Production deployment `dpl_EntwCbEMnPAxkHsGpc5s4xCMynsM`
passed/are READY; [main quality run 53169370895](https://github.com/tushar-rawat-22/skillmint-app/actions/runs/53169370895)
subsequently passed at that exact merge SHA.
No launch-readiness claim follows from deployment readiness.

At clean correction commit `ccae9fa9cd8698f09c0e09f5a8d863926c72f266`, local
synthetic reliability smoke (52 samples/28 requests) and average (164/92) passed
with zero unexpected/server errors and unchanged assertions/timeouts. The
historical networkidle cause did not reproduce and remains unresolved. Chromium
recovery plus Candidate/Recruiter responsive acceptance passed 21 tests; this
is not real inbox delivery, human acceptance or hosted capacity evidence.

The [January 1 local adapter proof](DEPLOYMENT.md#january-1-local-netlify-proof--partial-not-hosted-acceptance)
packages the actual 44-route application and probes the generated server
handler. Reproducible offline scripts now prove concurrent A/B SSR isolation,
cookie-absence denial, synthetic PDF/DOCX extraction and negative request bounds.
They also reproduce **missing proxy packaging**: current Next builds do not
discover root `proxy.ts` beside `src/app`. A disposable-only `src/proxy.ts`
counterfactual restores Next's proxy entry and Netlify's middleware inventory.
No application source was moved; full proxy/refresh, cache, callback and quota
acceptance remain blocked. See the [follow-up proof](DEPLOYMENT.md#reproducible-offline-handler-proof-and-proxy-blocker).
The [separately reviewed recovery alternative](PRODUCTION_SCHEMA_ROLLOUT.md#january-1-recovery-alternative--design-only)
does not waive the managed-role audit gap or current V16 recovery gate. Supabase
ticket SU-621959 has only an automated acknowledgement per founder evidence.
The unsigned December 31 proposal has expired; no credentials or artifact from
it may be reused. No Production access, provider setting, signup, paid account
or hosting deployment was performed in this work.

**PR #210 release checkpoint:** PR #210 merged normally through protected main
as `0ba75d0d6d8bfcd19a68ada7d2c77305035fd933` from reviewed exact head
`b4905348910a70f343ed88122dbeb9f5df4da152`. Pre-merge quality, OAuth, both
CodeQL analyzers and Preview passed; no unresolved threads remained. Post-merge
OAuth and both analyzers passed and Production deployment
`dpl_3VyPyXk2xgMYgRaH5Kx8qQ5gnnqV` is `READY` at the exact merge SHA.
[Main quality](https://github.com/tushar-rawat-22/skillmint-app/actions/runs/52789738668)
subsequently passed at that exact merge SHA.

Founder-authorized **metadata-only** discovery confirmed an active audit gap:
`pgaudit.log=none`, managed-role statement logging overrides, and unverified
retention/filtering/ingestion and provider maintenance coverage. Explicit
read-only transactions returned `transaction_read_only=on`; no application
records or credentials were read. The [conditional freeze monitor](PRODUCTION_SCHEMA_ROLLOUT.md#authorized-metadata-discovery-and-conditional-freeze-monitor--december-30)
is not executable acceptance under today's coverage. Recovery remains BLOCKED;
the December 31 window is unsigned. No backup, linked dry run, hosted write,
migration or logging change occurred.

PR #209 merged through protected main as
`d1bb132016917f5ee842b06585c2ce1150a16ab6` after fresh independent review,
exact-head quality/OAuth/both CodeQL/Preview, audits and frozen inventory checks.
Its dependency-security correction preserved Dependabot attribution and normal
forward history.
Only three development lock nodes changed; exact frozen pins were reconciled
after reproducing the original failure, not bypassed. Local Phase 1A, lint/build,
audits and relevant fixtures pass. Post-merge CI/deployment evidence remains a
separate check; no Production database access or schema change accompanies it.

The PR #211 reconciliation retains all existing work and merges the resulting
main normally, without force-push. Its new local-only recovery regression proves
the consumed challenge cannot be reused even when the widget's `reset()` throws,
including native form resubmission and a fresh-token retry at 320 px. All 14
Turnstile browser tests, lint and build passed. The first new-test attempt had
an ambiguous alert locator; it was corrected to the form's alert, not weakened.
The development server also emitted two destination-stream errors during the
suite; passing assertions do not certify an error-free launch or settle their
cause. This remains an explicit #130 reliability observation.

V16 is required for the current two-sided sharing expiry contract, not for every
possible public-discovery scope. A [restricted-scope assessment](DEPLOYMENT.md#v16-necessity-depends-on-scope--engineering-assessment-not-release-approval)
distinguishes those cases without disabling a feature, bypassing direct RPC
boundaries or waiving #130. The [application-specific hosting matrix](DEPLOYMENT.md#application-specific-hosting-fit--december-30)
identifies Netlify Free as the closest commercial-terms/Node fit, but no provider
has received a verified SkillMint runtime/capacity acceptance result here.

Unmerged #130 engineering adds passive, bounded request-lifecycle evidence to
the existing reliability suite without changing its assertions or timeouts.
Deterministic diagnostics and sequential local smoke/average passed with zero
unexpected/server errors, explicitly labeled dirty-tree development evidence.
The earlier interception experiment failed and was removed; one overlapping-build
run was invalidated and is recorded in the [reliability evidence](PRELAUNCH_RELIABILITY_BASELINE.md#december-30-passive-lifecycle-diagnostics--unmerged-engineering).
The historical `networkidle` defect is not declared fixed. Real recovery-email,
abuse-control and human Candidate/Recruiter acceptance still require their
existing founder-controlled provider/mailbox and cohort decisions.

**Historical PR #208 release checkpoint:** Canonical main was then independently
verified as `6349910f18460469b65a5a3fdc487152b5b3347c`, the protected squash
merge of reviewed head `a1ddada8637f7435ce226a50f30e5c7345c636ea`.
Exact-main [quality](https://github.com/tushar-rawat-22/skillmint-app/actions/runs/52782221683),
[OAuth](https://github.com/tushar-rawat-22/skillmint-app/actions/runs/52782221549)
and [both CodeQL analyzers](https://github.com/tushar-rawat-22/skillmint-app/actions/runs/52782221212)
passed. Read-only provider evidence identifies Production deployment
`dpl_8313sRn6Zvv45eu6vu5ihfonZAwK` as `READY` from that exact SHA.
The merged procedure adds a shared read-only
exported snapshot to every database dump and its source inventory. It does not
claim global/provider or external-state recovery. Provider role baselines,
managed/application catalogs, non-snapshot sequence allocation and remaining
DDL/role-freeze evidence have explicit fail-closed bounds in the
[revised rollout proposal](PRODUCTION_SCHEMA_ROLLOUT.md#synchronized-recovery-engineering--merged-pr-208).

Disposable restoration additionally suppresses extension workers before loading
backup SQL and verifies project-scoped cleanup before final PASS. This prevents
background job replay; it does not certify arbitrary SQL or general network
egress isolation. Those trust boundaries remain explicit in the proposal.

No Production authentication, credential access or real capture occurred.
Recovery remains BLOCKED on independent DDL/role-freeze evidence. The December
30 authorization does not transfer; fresh founder approval of the
reviewed exact procedure is required. Existing historical recovery and migration
rehearsal coverage remains; neither migration SQL nor its hashes change.

**Remaining launch gates, reconciled December 30:**

1. V16 recovery certification: complete independent whole-interval DDL/role
   evidence, then a fresh recovery-only founder approval bound to the merged
   procedure digest. No current artifact is claimed. V16 execution is a later,
   separately authorized stage, not a consequence of merging recovery tooling.
2. [#130](https://github.com/tushar-rawat-22/skillmint-app/issues/130): real known-account
   recovery delivery/timing, expiry, one-time/replay, non-enumeration, abuse
   controls and Candidate/Recruiter journey acceptance remain distinct from
   synthetic CI. Do not send test emails or enable signup without approval.
3. [Reliability investigation](https://github.com/tushar-rawat-22/skillmint-app/issues/130#issuecomment-8190427044):
   preserve the observed `/upload` `networkidle` failures. A pending profile
   prefetch is evidence, not a demonstrated root cause. Next independent local
   work is a bounded synthetic request-lifecycle diagnostic; changing readiness
   assertions or extending timeouts is not accepted as a fix.
4. [#184](https://github.com/tushar-rawat-22/skillmint-app/issues/184#issuecomment-8190028655):
   retain the reviewed zero-cost hosting shortlist and historical adapter proof.
   Netlify compatibility/capacity and current Workers CPU/runtime compatibility
   remain unproved. Do not duplicate the old adapter, assume a historical build
   proves current runtime support, create hosted resources or change providers.
5. The development-only `minimatch` advisory was corrected by merged
   [PR #209](https://github.com/tushar-rawat-22/skillmint-app/pull/209).
   Its original Phase 1A lockfile-hash failure was reproduced and corrected only
   after dependency/script review. Fresh production/all audits report zero;
   exact-head quality and both CodeQL analyzers passed. Historical failed/neutral
   runs remain evidence, not the current verdict.

This reconciliation advances the evidence/decision boundary, not product scope:
no new recovery email, hosting account, provider setting or public-signup change
was made. The next safe engineering candidate is the local reliability diagnostic;
commercial deployment and real recovery acceptance still need their applicable
founder decisions. Broader launch acceptance stays open under #130; Issue #195
remains closed on its specific completed repair acceptance.

**December 29 release checkpoint:** PR #206 merged through protected `main` as
`ff61db743534e439b3265fe249a397ff6ccb7326`. Its exact-head quality, migration
rehearsal, OAuth, CodeQL and Preview checks passed; post-merge CI and OAuth
passed, both CodeQL analyzers passed, and Vercel Production is `READY` from that
exact SHA. The 11-file evidence/manifest update changed no migration SQL or
hash. Issue #195 is closed with its bounded engineering and December 28
Production postflight acceptance recorded. Broader account-journey, recovery
delivery, abuse-control and public-signup acceptance remains under #130;
commercial hosting remains #184.

PR #207 adds the default `post-repair-v15` recovery profile:
exactly 17 migrations, V16 absent, the hash-pinned repaired deletion-function
body and frozen ownership/signature/search-path/effective ACL contract.
Explicit `pre-repair-v15` retains historical 16-migration rehearsal coverage;
new captures reject that historical profile. Synthetic local tests reject
missing/extra/duplicate versions, mismatched profiles, altered function/security
contracts and corrupt checksums. The local V16 rehearsal reproduces the actual
post-repair order, proves ordinary push rejects the earlier missing V16, and
proves `--include-all` lists and applies only V16 while retaining the repaired
deletion function. These changes are engineering evidence; consult PR #207 for
its exact merge/check state. They do not provide fresh Production recovery certification or authorize
Production authentication, a linked dry run, or V16 execution.

At the historical PR #207 checkpoint, independent-review corrections required the explicit local-reset guard
and strict arguments before V16 rehearsal mutation. New format-2 manifests must
name synthetic or Production provenance; only explicit historical-profile
selection permitted unclassified format-1 artifacts. Source evidence was
inside one repeatable-read read-only transaction. Its separate dump processes
did not share a snapshot: matching counts could not rule out concurrent changes.
PR #208 supersedes that new-capture path as described above.
The rollout authority records that limit, the unsigned recovery-only proposal,
150-minute planning budget, fresh private-helper specification and retention
boundaries. No current recovery artifact or hosted-stage approval is claimed.

The unchanged reliability suite's first PR #207 quality attempt timed out at
`networkidle` on `/upload`; one unchanged retry and local smoke/average stages
passed. The original failure remains tracked under #130. It is not erased by
green CI and no timeout/assertion change is part of this recovery work.

**December 28 Issue #195 Production repair rollout:** Founder authorization
named canonical `main` `5652a7811263d9c3176361e227f9e72a461481d6`, the
`skillmint-beta` target, operator/recovery owner, bounded maintenance window,
and exactly migration `20261210171711_restore_v11_account_deletion_cleanup.sql`
at SHA-256
`ca0343893b9999bac1fec4386682e10d7afdc2dee2561fd510705e5ee3218b74`.
Pinned Supabase CLI `2.109.1` linked only the manifest-generated disposable
workdir. The immediate dry run listed that repair alone, with V16, roles,
seeds, environment files, and credentials excluded. The legitimate migration
mechanism applied the repair and inserted its existing repository version.

Fresh independent history now contains exactly 17 entries: V1–V15 plus the
repair once. V16 remains absent and unauthorized. Rollback-contained Production
postflight passed the frozen function signature, `postgres` ownership,
`SECURITY DEFINER`, `search_path=pg_catalog`, service-role-only execution,
V14 lifecycle preservation, both restored V11 cleanup/absence branches, RLS,
Account A/B isolation, recruiter/candidate ownership, retry convergence,
fail-closed partial deletion, and zero persistent synthetic rows. The canonical
application release remained `READY` and returned HTTP 200 with valid TLS.

The CLI returned success but emitted a non-fatal post-commit catalog-cache
warning because its internal pg-delta runtime could not read a temporary CA
path. Independent migration history and the database postflight both passed;
no retry or migration-history repair was performed. The December 27 encrypted
recovery artifact reverified at its recorded checksum and was then deleted with
its dedicated image key and helpers under the founder-approved retention
procedure. The temporary Production password, operator workdir, link metadata,
and execution helpers were also removed and verified absent. Issue #195 was
subsequently closed after PR #206 merged and its release checks passed;
this rollout does not authorize V16, public signup, paid launch, or another
Production mutation.

**December 24 recovery-transport correction (PR #205):** Review of pinned
Supabase CLI `2.109.1` confirmed that its containerized `pg_dump` boundary does
not forward URL TLS parameters, the trusted root, or a minimum protocol. The
Issue #195 harness now fails closed on anything other than one `sslmode=verify-full`
and one absolute regular-file `sslrootcert`, uses CLI `2.109.1` only to generate
the exact dump scripts, and executes those scripts in the CLI-matched
digest-pinned PostgreSQL image with certificate and hostname verification plus
TLS 1.2 minimum enforced at `pg_dump` itself.

Disposable TLS endpoints prove a valid chain succeeds while a wrong CA,
hostname mismatch, and TLS 1.1-only server fail. Protected CI repeats that
endpoint matrix. This is repository and synthetic evidence; it neither
recreates the disposed recovery artifact nor authorizes Production
authentication, capture, linked dry run, or migration.

**December 23 dependency security reconciliation (PR #205):** The protected
Issue #195 recovery PR exposed a new high-severity audit gate on canonical
`main`: Mammoth.js versions through `1.12.2` are affected by
`GHSA-fp33-4hh4-xjj5`. The branch carries Dependabot's exact `1.12.3` update as
a separate attributed commit. `npm audit --omit=dev --audit-level=high` reports
zero vulnerabilities, and the Phase 1A frozen inventory now pins the reviewed
manifest range, resolved version, and lockfile SHA-256. This dependency change
does not imply that the Issue #195 repair has been applied to Production.

**December 23 Issue #195 recovery checkpoint (PR #205 evidence):** A
separately authorized December 22 read-only capture used pinned Supabase CLI
`2.109.1`, verified the exact Production target and V1–V15 history, confirmed
V16 and the Issue #195 repair absent, and produced a checksum-verified encrypted
logical artifact.

The isolated restore identified and locally corrected
provider-managed Auth column drift, restore-role default-privilege leakage, and
the schema dump's omission of the global `ensure_rls` event trigger. Independent
synthetic fixtures pass the corrected ownership, effective ACL, trigger,
migration-history, and fail-closed contracts. During a separately authorized
December 23 local-only window, the complete captured restore then passed from an
independent read-only remount, including component checksums, catalog and
migration-history reconciliation, ownership, effective function ACLs, event
trigger ownership/tags, RLS, V14 lifecycle preservation, and the expected
absence of the unapplied Issue #195 repair branches.

The disposable restore was removed, the encrypted artifact and its three
dedicated Issue #195 Keychain items were deleted before the private retention
deadline, and no Production authentication or hosted operation occurred. Local
recovery certification is therefore **PASS**. No Production migration is
authorized, and Issue #195 remains a launch blocker pending the separately
approved rollout and acceptance.

**December 19 dependency security reconciliation:** `package-lock.json` pins every resolved semver 6.x and 7.x copy to the patched `6.3.2` and `7.8.6` releases for [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6). The frozen Phase 1A inventory remains fail-closed: it pins the exact lockfile SHA-256 `f05f373156b355d8431a36badc8a3156ffbe47c253d5afb4c14267129751fe4f` and independently asserts every resolved semver version. This dependency-only repair changes no package manifest, application source, schema, migration, hosted data, or provider configuration.

**December 17 release truth:** PR #201 was squash-merged through protected `main` at `f64a23d32dfc166e3f7c2e2478d985ea20166162`. The exact-main CI, OAuth, and CodeQL workflows passed, Vercel Production reached `READY` from that exact SHA, and a fresh read-only hosted migration inventory remained exactly V1–V15. Neither V16 nor the Issue #195 repair was applied. Issue #195 remains open pending separately approved Production rollout and acceptance; application merge and deployment do not clear the account-deletion launch blocker.

**December 10 release truth:** Canonical GitHub `main` is `adf6a8f1e026f827d2cf9bc2075b3ccef24f5fa0`, the merge commit for PR #200. The exact-head `CI` and `Public OAuth contract` push workflows passed, and GitHub reports a successful Vercel deployment status for that SHA. This is repository and deployment-status evidence, not a fresh authenticated Production journey or provider-health claim. PR #197 remains an unmerged draft based on `833f905`; its November wording is historical and is not current authority.

**Issue #195 account-deletion status:** Merged regression-first engineering includes CLI-generated forward migration `20261210171711_restore_v11_account_deletion_cleanup.sql`, SHA-256 `ca0343893b9999bac1fec4386682e10d7afdc2dee2561fd510705e5ee3218b74`. It restores only the V11 recruiter role-map and candidate-review cleanup and `verified_absent` branches omitted by V14, while preserving V14 lifecycle cleanup, the frozen return signature, owner, safe search path, grants, HTTP contract, Auth ordering, and owner isolation. The Production migration is applied and passed the bounded catalog and behavior postflight. No real data or identity was deleted. Issue #195 is closed after evidence review and protected PR #206 merge; broader launch acceptance remains #130.

V16 remains pending and unauthorized. Because it is now the earlier missing migration, any future V16 rollout requires a separate reviewed `--include-all` inventory and dry run that list V16 alone, fresh recovery evidence, and new founder authorization. The Issue #195 approval cannot be reused for V16 or any other hosted mutation.

**December 17 reconciliation:** PR #201 is merged and the application deployment is `READY`; its migration remains repository-only. Fresh read-only Supabase evidence reconfirmed `skillmint-beta` healthy, exact migration history through V15, and both V16 and the Issue #195 repair absent. The merged implementation contains a manifest-driven disposable-workdir rehearsal that excludes V16 and an updated V1–V15 recovery harness. Production-linked dry run, fresh encrypted Production recovery capture and isolated restore, named operator/window/recovery owner, and founder migration approval remain absent.

The connected Resend account still has no sending domain, so issue #130's real recovery-delivery gate remains open. The connected Vercel team remains on Hobby, whose current terms restrict it to personal/non-commercial use, so issue #184 still requires an approved zero-cash commercial hosting decision. Public signup and paid commercial launch remain blocked.

**Version 2 transition baseline:** `783e1837028b92cf1edbf29f4699acdaa50df9f8`

**Commercial-readiness addendum (28 Oct 2026):** The connected Vercel team hosting `skillmint-app` is on Hobby, whose current terms restrict personal/non-commercial use. Paid SaaS compatibility is **not established**. See [hosting review](COMMERCIAL_HOSTING_REVIEW_20261028.md) and [issue #184](https://github.com/tushar-rawat-22/skillmint-app/issues/184). This addendum makes no claim that a contract was breached and changes no deployment. Production recovery email and V16 migration still have their own separate launch/approval gates.

This is the current-state entry point for the founder and maintainers. Before planning new work, fetch the current `main` branch and confirm its HEAD; this SHA records the implementation baseline audited for this document, not a promise that it will remain current.

**Current Production migration truth (verified October 9, 2026):** Production migration history from V1 through V15 is verified on `skillmint-beta`. V14 candidate lifecycle and V15 OAuth deletion reauthentication are applied and catalog-verified. **Production migration history through V15** is the current authority. The durable candidate lifecycle is Production-proven through Save → reload → Applied → follow-up → reload → provider refresh/recovery → deletion completeness under controlled account admission; see Issue #117 for exact acceptance evidence.

**Release checkpoint (October 10, 2026):** The secured application baseline before this documentation tranche is `d9f9fe1944a977f4ff616792d6075897732e4c5f` (PR #176 merged). Exact-main quality run `38075088519`, OAuth run `38075088410`, and CodeQL run `38075088218` passed, and Vercel reported success on that SHA. `skillmint-beta` remains recorded as `ACTIVE_HEALTHY`, with migrations V1–V15 present in the last verified Production inventory.

**V16 recovery checkpoint (October 15, 2026):** Canonical `main` is `4e2d8618a6658749d59a77a70eafcf4258d44d58` (PR #180). A fresh read-only Production preflight reconfirmed the exact `skillmint-beta` target, migration history through V15 including V14, V16 absent, relevant function/ACL contracts, and no relevant catalog drift. The sole pending migration is `20261013184117_proof_brief_share_expiry.sql`, SHA-256 `99166341fa448a69fdc4a13e03610a724e38eaeb3313e089828e5487d3a39d12`.

The existing October 14 encrypted logical backup passed checksum verification and a full isolated PostgreSQL 17.11 restore on October 15. Restored schema, data counts, migration history, RLS, constraints, policies, functions, ACLs, triggers, and event triggers matched the read-only Production inventory; the database restore completed in approximately 0.41 seconds. This proves the documented logical database recovery path, not provider-managed PITR or full-service recovery. Storage object bytes, credentials, hosted Auth/provider configuration, Edge Functions/secrets, Vercel, DNS, and firewall configuration remain separately managed. V16 is **READY FOR FOUNDER APPROVAL** at the technical gate, but remains unapplied and unauthorized; operator, window, recovery owner, and the founder decision are unsigned.

The public site is discoverable, but self-signup remains controlled. [Issue #130](https://github.com/tushar-rawat-22/skillmint-app/issues/130) controls Product and launch acceptance. Full public and authenticated browser journeys, Proof Brief expiry enforcement, adversarial cross-persona/recovery/deletion checks, and controlled load/scalability testing are not yet certified. No broad public launch or paid acquisition is approved. This is an operational checkpoint, not a substitute for exact-head checks before a new release.

The bounded [Prelaunch Reliability Baseline](PRELAUNCH_RELIABILITY_BASELINE.md) provides an executable zero-cost local production-build gate for sequential smoke and three-way mixed public/Candidate/Recruiter average load. Its initial clean implementation run passed both stages with 52/164 measured samples, p95 619.21/615.65 ms, zero unexpected errors, zero 5xx, exact expected negative classes, preserved owner/persona boundaries, one stored effect after an identical review retry, and successful return to one-user baseline.

The harness uses repository provider mocks and synthetic data, blocks unexpected browser egress, and keeps Production, real email/recovery, Greenhouse, analytics and paid services outside the run. This local gate does not establish hosted capacity or authorize stress, spike, soak, breakpoint, public signup or launch. Target resource and quota observability is still required before heavier stages.

## Repository context

SkillMint is a proof-aware Career Operating System for students, freshers, job seekers, and early-career users. It helps a user understand current resume evidence, realistic role direction, proof gaps, one job-specific match, and the next truthful improvements.

```text
Resume Reality
-> Profile-fit Roles
-> Active Target
-> Proof Confidence
-> Career IQ
-> Latest JD Match
-> Roadmap / Missions
-> Re-analysis and Re-score
```

## Product boundaries

- Career IQ is a deterministic, proof-aware readiness signal. It is not hiring probability, a placement chance, or a job guarantee.
- Proof Confidence measures resume-internal support and evidence candidates. It is not third-party proof verification; missing proof means unverified, not false.
- Profile-fit Roles describe general resume fit. Latest JD Match applies to one pasted job description and the resume context used for that match.
- Active Target changes focus and priority, not scores. Stale JD context must not appear current.
- Mission completion is self-progress. Scores move only after evidence changes and re-analysis detects it.
- Saved analyses are immutable account history. A signed-in user may separately choose one Workspace resume for cross-device discovery. The active report remains browser-local and alone powers the current browser dashboard; Workspace selection never changes it automatically.
- Anonymous and account-owned browser state are separate owner partitions. One account must not consume another account's browser partition.
- Clear workspace removes registered SkillMint browser data only. Saved-report deletion and backend account deletion are separate operations.

## Beta v1 status

| Sequence | Status | Boundary |
| --- | --- | --- |
| Block 1: Premium Product UI System | Complete and preserved | Premium light-first UI; no broad redesign |
| Block 2: Scoring Calibration + Truth Engine | Complete and frozen | Scoring and proof contracts are locked |
| Block 3: Mission Execution + Career Path Engine | Complete and frozen | Missions do not manipulate scores |
| Block 4: Active Target + JD Workflow | Complete, hardened, merged, and frozen | Target focus, owner isolation, and JD freshness remain locked |
| Block 5: Data Controls + Trust Center | Complete, verified, merged, synchronized, and frozen | Isolated engineering proof; no production claim |
| Public brand collision gate | Reopened for the two-sided beta; collision screen complete, selection pending | Presentation-only shortlist; no domain purchase or internal rename |
| Block 6: Privacy-safe Analytics + Founder Dashboard | Engineering implementation and isolated verification complete | Production rollout and activation are deferred; no Production-readiness claim |
| Block 7: Beta Launch Readiness | Historical broad public-launch path stopped; Block 7.1 remains complete | Its former Block 7.2 sequencing is superseded as current authority by the Version 2 transition |
| Phase 1 — Resume Workspace | Complete; Phase 1A–1B local, isolated hosted, and synthetic Preview gates passed; real-user evidence remains pending during controlled early access | Phase 2 preserves the separate Workspace, browser-active report, export, and deletion contracts |
| Phase 2 — Resume Progress and Comparison | Engineering complete, merged through PR #26, deployed, and directly route-verified | Engineering/deployment closure only; no authenticated Production comparison, hosted PostgREST, real-user, scoring, mission, Active Target, or browser-key authorization |
| Phase 3 — Explainability | Read-only inspection and one bounded readiness-truth repair complete through PR #28; broader expansion deferred | The unsupported forecast was removed without a replacement prediction; recurring comprehension evidence remains pending |
| Phase 4 — Guided execution and onboarding | Read-only inspection and one bounded upload-accessibility repair complete through PR #30 | Broader Phase 4 work is deferred pending recurring controlled-user evidence; no controlled invitation or launch authorization |
| Phase 5A — Controlled Access Foundation | Engineering implementation complete | Application signup defaults closed; the later bounded inventory verified provider signup disabled and email login enabled |
| Phase 5B — Production Rollout Foundation | V1–V15 and the Issue #195 repair are Production-verified | V16 remains unapplied and unauthorized; fresh post-repair recovery certification and separate approvals are required |
| Two-sided beta — public IA and synthetic recruiter demo | Implemented and merged through PR #45 | Both demos remain deterministic, gated, and structurally isolated from Supabase session refresh, analytics, storage, and external requests |
| Two-sided beta — candidate Proof Brief | Engineering implementation, isolated database verification, and independent security/privacy review complete | Default-private, revocable link-only sharing and V10 persona foundation; V10 is applied in Production. Expired-link rejection remains a launch-acceptance gap |
| Two-sided beta — recruiter evidence review | Engineering implementation, isolated verification, and independent security/privacy review complete | Server-owned recruiter persona, deterministic role maps, atomic live-token review submission, and candidate-owned structured feedback; V11 is applied in Production |
| Google OAuth account-deletion reauthentication | Engineering and V15 hosted rollout complete; destructive Production acceptance blocked before consent by a reproducible Google HTTP 400 | One-time user/provider/purpose-bound proof preserves the frozen password-AMR deletion path; public OAuth flags remain closed and no provider token is persisted |

Block 5 feature commit: `5a8364b25f3f0ae657f55a9a354158d6181f1083`

Block 5 merge commit: `3cb5e28050cf93e42e53405f0f2be9d12e756e27`

Blocks 1–5 are frozen. Future work may extend the product only while preserving their behavior, evidence, identities, and non-claims.

The Google deletion extension keeps the existing password-AMR contract intact
and adds a separate server-derived flow for Google-linked accounts. Its
dedicated PKCE callback stores only an HttpOnly verifier during the round trip,
does not persist the returned OAuth session or provider tokens, requires the
same verified Auth user, and produces a ten-minute proof consumed atomically by
the protected deletion route. The V15 migration is timestamped after deployed
V13 but before the unrelated pending V14 candidate-job migration so the bounded
provider gate could be rolled out independently. V15 is now applied and
catalog-verified in Production.

The disposable-identity deletion acceptance is still blocked by Google's
reproducible pre-consent HTTP 400. This does not authorize public OAuth
activation or a claim of Production deletion closure.

Block 6 engineering implementation and isolated verification are complete. The isolated hosted migration and ACL verification passed, including the V7 additive ACL repair, and the isolated live-security gate passed. These results do not prove Production behavior or authorize Production rollout.

Post-Block-6 maintenance completed the founder invalid-token repair and the data-control provider-status and account-reauthentication repairs. PostCSS CVE-2026-45623 / GHSA-6g55-p6wh-862q was patched. As verified on July 24, 2026, GitHub reported zero open Dependabot alerts; this is a dated observation, not a permanent guarantee.

Launch-critical repository hardening now shares a 4 MiB resume-upload contract
across client and server, rejects scanned PDFs with a typed 422 response,
bounds file and DOCX archive validation, sanitizes password-recovery failures,
serves a static security-header baseline, reduces the health response to a
coarse no-store status, and runs those contracts in CI. This work does not
configure a hosted WAF or CAPTCHA provider, authorize or contact Production, or
begin Phase 2.

Block 7.1 confirmed and repaired a resume owner-isolation race. Account A data can no longer be rebound to Account B at persistence or publication time, and an already Account-A-authenticated request may finish only as Account A. The repair merged through PR #17 at `2401db7b8613879119a000b4a5019f7f68d88ef4` and received the independent verdict `PASS_SAFE_FOR_COMMIT_GATE`. See [Block 7.1 Closure](BLOCK_7_1_CLOSURE.md).

Version 2 Phase 1A implements Resume Workspace v1 as a separate account-owned selection over immutable saved analyses. Explicit set/change/clear actions do not change the browser-active report; a fresh browser gets an offer that must be accepted. V8 uses a one-row owner key, composite owner/source foreign key, active-user RLS, least-privilege column grants, and database-controlled selection timestamps. Account count/export, individual and bulk saved-report deletion, protected account deletion, and Account A/B stale-result guards include the selection without changing their existing public boundaries.

The July 28 Phase 1A local gate replayed V1–V8 from empty, matched the catalog and generated types, passed transactional positive/negative ownership and lifecycle probes, local schema lint, deterministic preservation suites, affected cross-browser tests, source lint, build, and diff checks.

Phase 1B then applied the ACL-normalization migration and V8 exactly once to isolated staging, aligned migration history through V8 with a zero-pending dry run, and passed hosted lint, catalog verification, an 18/18 rollback-contained behavior probe, and protected-Preview target verification. Synthetic signed-in Preview checks preserved the separation among saved history, account Workspace selection, and the browser-active report; the final fresh-browser slice passed 8/8. Temporary credentials were revoked, disposable data returned to zero, Preview protection was restored, and Production was not contacted. See [Version 2 Resume Workspace Phase 1B Closure](V2_RESUME_WORKSPACE_PHASE_1B_CLOSURE.md).

Version 2 Phase 2 engineering is complete. Core commit `02501543fdb39a7ad51d08a29adb15a175844f15`, UI commit `4f777b0e149bb148319c4c38cd1e9cb51d91e4e8`, and reviewed feature head `47f30a6300375ebdfeb48109a9ad6d82c3a67e39` merged through PR #26 at `17b1167d9d01ad2e30bc3ecbab55ddbbc93ef433`. The evidence-only comparison uses exactly two explicit same-owner saved reports, refetches only that pair, derives sanitized evidence in memory, and creates no score comparison, URL selection state, browser-storage key, comparison persistence, export record, Workspace change, browser-active report change, resume-sync change, or analytics event. See [Version 2 Resume Progress and Comparison Architecture](V2_RESUME_PROGRESS_COMPARISON_ARCHITECTURE.md).

Pull-request CI run #49 passed, and main push CI run `30469897446` passed at the exact merge commit. Vercel deployed the resulting `main` application. The general read-only Production smoke passed, and a direct request to `/resume/compare` returned HTTP 200, remained on that route, returned HTML, and displayed “Compare saved report evidence” without a visible application, internal-server, or not-found error. Phase 2 is operationally closed for engineering and deployment. Authenticated Production comparison was not performed, hosted Production PostgREST pair and pagination behavior was not verified, and real-user comprehension and decision-value evidence remains pending. This closure is not controlled-launch authorization, market validation, or permanent Production-readiness proof.

Phase 3 began with a read-only explainability architecture inspection that completed without repository changes and returned `IMPLEMENT_A_BOUNDED_SLICE`. It found one demonstrated repository truth defect: the dashboard's unsupported numeric “Projected Readiness Path” used synthetic 30/60/90-day Career IQ gains that implied completing the next mission predicted score movement. The frozen contract instead treats mission completion as self-progress; Career IQ changes only when underlying evidence changes and a later analysis detects it.

The accepted bounded repair removed the unsupported numeric “Projected Readiness Path” from the dashboard. Implementation commit `2b772d8ccefd1f1484baa727e6f230318ab3288c` and reviewed head `98ec7eaa4dbbae824d48d6b29958c022cbe6a22e` merged through PR #28 at `2f443d4c595e01523015aae3b9b2072eebfba9c6`. Initial pull-request CI run `30513546806` failed because the protected integration fixture retained a stale protected-fixture hash for the changed mission-path fixture; the second commit updated only that exact hash pin, not runtime behavior. Replacement pull-request CI run `30514124663` and main push CI run `30514466459` passed. Vercel reported a successful Production deployment, and the general read-only Production smoke passed. The feature branch was then removed locally and remotely, with local `main` and `origin/main` synchronized at the merge commit.

The repair added no replacement forecast, probability, confidence range, timeline, estimated score gain, or future-readiness claim. Current Career IQ, Readiness Signals, mission guidance, scoring formulas, mission semantics, Active Target, roadmap, storage, ownership, Workspace, browser-active report, analytics, export, deletion, schema, migrations, dependencies, and lockfile contracts were preserved. Broad Phase 3 explainability expansion remains deferred pending demonstrated recurring comprehension evidence; this bounded engineering, deployment, and operational result does not establish user comprehension, market validation, broad Phase 3 value, unrestricted Production readiness, or controlled-launch authorization.

The completed read-only Phase 4 inspection covered guided execution and onboarding, made no repository changes, and returned `IMPLEMENT_A_BOUNDED_SLICE`; it did not authorize a broad onboarding redesign. It found one demonstrated launch-relevant defect on the canonical resume-upload surface: `display:none` removed the native file input from keyboard interaction, processing lacked bounded status/live semantics, visible failure lacked alert semantics, and “Drop your resume here” inaccurately claimed an interaction that did not exist. Other onboarding, signup-sequencing, dashboard-hierarchy, and guided-flow concerns remain plausible risks rather than demonstrated user behavior.

The bounded upload-accessibility repair made the native input the keyboard-reachable native chooser and kept it as the sole chooser authority. Opacity now keeps it visually unobtrusive without removing it from interaction, the surface shows visible focus treatment, and “Choose your resume file” removed the inaccurate drag-and-drop wording; no drag-and-drop implementation was added. The exact `.pdf`, `.docx`, `.txt`, and 4 MiB contracts are unchanged. Indeterminate processing gained a concise polite announcement through processing status and busy semantics without fabricated percentages, while sanitized failures gained failure alert semantics. Retry behavior and successful `/resume` routing remain preserved.

Implementation commit `0eb4cd94e1a5e642ab9dd6350bfa4153197dd45c` merged through PR #30, “Make resume upload keyboard accessible,” at `6793c946de045d7c1fe3cf45e84d8ed25fe23d5f`. Launch-hardening fixtures passed 30/30; Chromium launch-hardening passed 7/7; the focused regression passed 1/1 in Firefox and 1/1 in WebKit; and Chromium accessibility/responsive coverage passed 3/3. Affected authentication, ownership, Resume Workspace, and Resume Comparison browser suites, the complete CI offline-contract sequence, lint, and the 24-route Production build passed. Pull-request CI run `30522914931` passed against the reviewed head, and main push CI run `30523438736` passed at the merge commit. Vercel reported a successful Production deployment, and the general read-only Production smoke passed. The feature branch was removed locally and remotely, and local `main` and `origin/main` synchronized at the merge commit.

The slice added no new onboarding state, browser-storage key, analytics event, scoring or mission change, ownership or persistence change, schema, migration, dependency, lockfile, or CI change. Local and CI browser semantics do not prove identical audible output across every screen-reader/browser combination, so real assistive-technology evidence remains pending. The general Phase 4 smoke proved route availability only and was not authenticated functional accessibility validation of the Production upload flow, keyboard behavior, screen-reader output, or other assistive technology.

No controlled user was invited, and no real-user onboarding, abandonment,
comprehension, or accessibility evidence was collected during that phase. At
that closure, broader Phase 4 guided-execution and onboarding work is deferred pending recurring controlled-user evidence. Its
then-current invitation and public-beta restrictions are historical and were
superseded by the August 23 founder authority. At that closure,
**Controlled-user invitations remain unauthorized** and **Production migrations remain unauthorized** recorded the applicable boundary; Production migrations
and hosted activation still require their current gates.

Phase 5A adds a server-only `SKILLMINT_PUBLIC_SIGNUP_ENABLED` application gate. Public signup defaults closed unless the trimmed, case-insensitive value is exactly `true`; the closed state renders no signup form or account-creation controls, collects no prospective-user data, and directs existing users to login. The shared auth submission path independently refuses disabled signup while preserving existing-user login and sanitized errors.

This is an application-level public-registration gate, not an invitation system or authorization boundary. The hosted control was unverified and unchanged during Phase 5A. The bounded July 30 Production inventory later verified provider signup disabled and existing email login enabled; both states must be preserved. Enabling registration, changing hosted configuration, controlled invitations, public launch, Production schema work, and migrations remain separately authorized gates. Merge or deployment alone does not authorize controlled access.

The following Phase 5B paragraph is a historical July checkpoint retained for fixture and decision provenance; the October 15 checkpoint at the top of this document supersedes its Production inventory. Phase 5B originally recorded a verified Production exact V1+V2 versioned catalog baseline plus the known untracked `public.rls_auto_enable()` drift, with unknown migration-history and table-grant visibility. Its offline validator kept `CATALOG_BASELINE=V1+V2`, separately reported `CATALOG_DRIFT=public.rls_auto_enable`, returned `NO-GO`, and reported the then-current zero-backup, no-PITR, disabled SSL enforcement, absent custom SMTP, disabled CAPTCHA, enabled email auto-confirm, six-character password minimum, unknown table-grant visibility, and untracked-function blockers.

That July inventory did not capture the function's live owner, exact event-trigger contract, or body. The forward migration after V8 therefore failed closed unless an authorized preflight matched the exact repository function-owner and event-trigger-owner contract, including `postgres` ownership for both; it snapshotted that contract across the ACL-only change but intentionally did not inspect the body. Exact body verification remained an authorized rehearsal and postflight requirement. See [Production Schema Rollout Authority](PRODUCTION_SCHEMA_ROLLOUT.md) for the superseding evidence.

At that checkpoint, the repository foundation did not resolve a blocker, apply V3–V8, normalize the live function, repair migration history, change Auth, enable analytics, contact a hosted service, or authorize invitations. Production rollout remained `NO-GO`.

The then-pending V10 foundation added owner-qualified candidate Proof Briefs and a
server-owned account persona. Proof Brief mutations use an authenticated
same-origin server route that reloads the exact account-owned saved analysis
and derives the public payload; browsers retain owner-only read access and
cannot supply payloads or token hashes. Client-writable saved-profile labels are
not publication authority; only server-owned canonical skill labels can enter
the public payload.

Proof Briefs contain only a strict derived
evidence payload, default to `PRIVATE`, and can be shared through a revocable
`LINK_ONLY` token whose raw value is never stored. Public lookup exposes no
table access and returns only the payload and sharing timestamp. Account export
v4 includes the persona and brief without the owner or token hash; saved-report
and account deletion remove the new records without changing their frozen
public return contracts. At that checkpoint this was repository and synthetic-browser evidence, not a Production schema claim. V10 was subsequently applied and is present in the current verified migration history.

The August 23 isolated database rehearsal replayed V1 through V10 from an empty
local PostgreSQL database. Ten rollback-contained probes then confirmed owner
read isolation, denial of browser DML and token-hash reads, denial of anonymous
table reads, exact allowlisted public RPC projection, revocation, and cascade
deletion. No hosted database was contacted during that August 23 rehearsal; V10 was subsequently applied to Production and is present in the current migration history.

The subsequent local V1–V11 replay passed. Twenty additional database probes
confirmed that authenticated browsers cannot mutate personas, role maps,
candidate reviews, or the service-only mutation functions directly. The probes
also exercised the owner-qualified review-to-brief foreign key, internal-column
denials, a concurrent ten-map cap, and review submissions racing both link
revocation and replacement. Role maps and reviews remain owner-isolated; anon
reads are denied; candidate feedback survives removal of the recruiter-owned
map without retaining recruiter identity; and Proof Brief deletion cascades the
candidate review. This remains isolated evidence, not a Production schema claim.

Analytics collection remains disabled. The Phase 2 application deployment did
not perform a Production database rollout, enable analytics, or satisfy the
broader Production-readiness gate.

The bounded Request Access distributed rate-limit gate closed on September 12,
2026. Vercel Hobby now applies one zero-cash, Production-host-only firewall rule
to `POST /api/access-request`, using a coarse per-IP, per-region fixed window of
five requests per 600 seconds with HTTP 429 over limit. The application
in-process limiter remains secondary defense in depth; Preview and unrelated
routes are excluded. Live invalid-payload verification produced no durable
access-request row and recovered after the actual window.

Broader Production founder configuration, retention scheduling, legal approval,
and operational ownership approval remain deferred. Environment separation was
independently verified on July 27, 2026: Preview is staging-scoped and Production
is Production-scoped. Vercel Production environment-variable records were
re-scoped to Production-only while preserving the Production target; that
earlier environment-separation action did not redeploy the then-live application
or contact the Production Supabase database.

The supplied fresh Preview verification found zero Production-reference hits. Counts describe events, never people; there is no identity, unique-person, active-user, retention, cohort, or session metric contract. See [Version 2 Transition Gate](V2_TRANSITION_GATE.md), [Privacy-safe Analytics Collection](ANALYTICS.md), and the [Block 6 Rollout Runbook](BLOCK_6_ROLLOUT_RUNBOOK.md).

## Release boundary

**Founder override — 2026-08-23:** the company objective is now a public
two-sided product beta for candidates and recruiters. The
[Two-sided Public Beta Authority](TWO_SIDED_PUBLIC_BETA.md) supersedes the former
investor-only deployment sequence and the earlier statement that public-beta
product work was unauthorized. Blocks 1–5, evidence truth, ownership, privacy,
and synthetic-demo isolation remain preserved.

This authority permits repository implementation, reviewed branches and pull
requests, and isolated verification. It does not by itself authorize a
Production migration, OAuth-provider switch, analytics activation, public
signup switch, domain change, or deployment before the applicable gates pass.

The retained future Production-readiness boundary is:

```text
Production rollout
+ externally verified and monitored privacy/support contact operations
```

Production schema inventory and rollout, environment/origin coordination, operational ownership, incident and rollback handling, legal review, and provider backup/log retention claims remain outside the verified repository closure. A Vercel deployment or successful build does not by itself satisfy this boundary.

Historical July 30 inventory (superseded by the current migration checkpoint above): the automatic fail-closed deployment was not a Production database rollout claim. At that time only V1+V2 were catalog-verified, V3–V8 were pending, and V8 was applied only to isolated staging. This is retained as dated evidence, not current database state. Analytics collection remains disabled.

## Historical August 23 sequence (superseded)

The list below records the August 23 build sequence, not the present release plan. [Issue #130](https://github.com/tushar-rawat-22/skillmint-app/issues/130) controls current Product and launch acceptance; no public self-signup or market release is authorized until its gates and the broader pre-market checks pass.

1. Follow the [Two-sided Public Beta Authority](TWO_SIDED_PUBLIC_BETA.md).
2. Build candidate and recruiter public entry points and isolated synthetic demos.
3. Build default-private, candidate-authorized Proof Brief sharing and the
   smallest recruiter evidence-review workflow without ranking or hiring
   predictions.
4. Prepare OAuth and server-owned persona boundaries, structured feedback, and
   privacy-safe first-party analytics while keeping hosted activation off.
5. Independently review security and privacy changes, then rehearse the
   Production schema and operational launch gates before any public switch.
6. Keep payments, candidate discovery, automated decisions, broad rebranding,
   domain purchase, and third-party analytics outside this beta.

SkillMint is the public product name used by the live website. A future brand/domain purchase remains a separate decision; no paid domain or unrestricted launch is authorized.

## Question-specific authority

Use the evidence relevant to the question instead of one universal ranking:

- **Implementation truth:** inspect fetched Git chronology, current source, tests, schemas and configuration, and current implementation contracts. Code proves implementation, not strategy; tests prove only exercised behavior; build or deployment success does not prove release readiness.
- **Frozen verification evidence:** use SHA-pinned closure, QA, and frozen contract documents for the result and scope they record. Do not rewrite historical evidence, combine separate test layers, or claim that historical `/tmp` artifacts remain available.
- **Current product intent:** use explicit founder decisions durably recorded in the repository, beginning with the [Version 2 Transition Gate](V2_TRANSITION_GATE.md), then the current approved roadmap and decision documents, then constitution, vision, strategy, and compatible product requirements that have not been superseded. A conversation-only decision must be recorded in the repository before implementation. Code cannot silently cancel founder-approved strategy, and product documents do not prove implementation.
- **Historical material:** older UX, UI, architecture, API, database, AI, sprint, and launch documents preserve rationale when clearly classified. They do not prove implementation or grant current authorization when superseded.
- **Conflict rule:** identify the question and its relevant authority, record the contradiction, do not reinterpret a frozen contract, and obtain and document a founder decision when sequencing remains unresolved.

## Authoritative references

- [Two-sided Public Beta Authority](TWO_SIDED_PUBLIC_BETA.md)
- [Beta v1 Build Roadmap](BETA_V1_BUILD_ROADMAP.md)
- [Version 2 Transition Gate](V2_TRANSITION_GATE.md)
- [Version 2 Dynamic Execution Roadmap](V2_DYNAMIC_EXECUTION_ROADMAP.md)
- [Resume Workspace v1 Architecture](RESUME_WORKSPACE_V1_ARCHITECTURE.md)
- [Version 2 Resume Progress and Comparison Architecture](V2_RESUME_PROGRESS_COMPARISON_ARCHITECTURE.md)
- [Brand & Domain Decision Gate](BRAND_DOMAIN_GATE.md)
- [Scoring System](SCORING_SYSTEM.md)
- [Mission System](MISSION_SYSTEM.md)
- [Career Path Engine](CAREER_PATH_ENGINE.md)
- [Active Target Workflow](ACTIVE_TARGET_WORKFLOW.md)
- [JD Workflow](JD_WORKFLOW.md)
- [Data Controls](DATA_CONTROLS.md)
- [Data Export](DATA_EXPORT.md)
- [Data Map](DATA_MAP.md)
- [Account Deletion](ACCOUNT_DELETION.md)
- [Trust Center](TRUST_CENTER.md)
- [Block 5 Closure](BLOCK_5_CLOSURE.md)
- [Deployment Safety Guide](DEPLOYMENT.md)
- [Block 6 Rollout Runbook](BLOCK_6_ROLLOUT_RUNBOOK.md)
- [Production Schema Rollout Authority](PRODUCTION_SCHEMA_ROLLOUT.md)
- [Block 7.1 Closure](BLOCK_7_1_CLOSURE.md)
- [Version 2 Resume Workspace Phase 1B Closure](V2_RESUME_WORKSPACE_PHASE_1B_CLOSURE.md)
- [Release Notes](RELEASE_NOTES.md)
- [Documentation Map](README.md)
