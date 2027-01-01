# SkillMint deployment

This is the current operator path for deploying SkillMint. Historical rollout notes belong in release records, not here.

## Current authority

- GitHub `main` is the source of truth for releasable code.
- Vercel is the active web host. Production must resolve to the exact `main` commit that passed required checks.
- Supabase project `skillmint-beta` is the active Auth and data backend.
- Public self-service account creation is **not launch-ready** while GitHub issue #130 remains open. Do not remove controlled-admission behavior or claim open signup until that gate is closed with Production evidence.
- `/support`, `/privacy`, authentication and recovery surfaces are production-facing and must remain usable even while signup is controlled.
- The Issue #195 repair is applied and postflight-verified in Production. History contains V1–V15 plus repair `20261210171711` once; V16 remains absent and unauthorized. Because V16 is now the earlier missing migration, any future rollout requires a separately approved `--include-all` inventory/dry run that lists V16 alone and fresh recovery evidence. See [Production Schema Rollout Authority](PRODUCTION_SCHEMA_ROLLOUT.md).
- A READY deployment is necessary but not sufficient. Release acceptance requires exact-head checks plus affected-route Production verification.

## Environment contract

Never commit secrets. Configure environment values in the provider and keep `.env.example` limited to non-secret names and safe examples.

Required browser-side Supabase values:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

`SUPABASE_SECRET_KEY` is server-only and is required by trusted server functionality that needs administrative authority, including the protected account-deletion path. It must never use a `NEXT_PUBLIC_` prefix or enter browser bundles, logs, or test artifacts. Other required server-side values depend on the deployed feature set and are validated by the application's readiness checks. Treat a missing critical server value as a failed deployment, not as a warning to work around.

`SUPABASE_DB_URL` is operator-only for controlled migration and isolated database verification. It is not part of the deployed Next.js runtime and must not enter browser bundles, ordinary Preview/runtime configuration, logs, or repository history. Load it only for an explicitly authorized database operation after verifying the intended target; repository presence never authorizes a Production migration.

Analytics remains opt-in. Do not enable analytics or founder-only surfaces merely to make a deployment pass.

## Release path

1. Start from the latest `main` and keep the change bounded.
2. Run the repository's required checks for the affected slice. A P0/P1 fix needs a regression first where practical.
3. Open a pull request and wait for exact-head required checks. Do not merge a stale or failing head.
4. Verify the Vercel Preview when the change affects runtime or UI behavior.
5. Merge only after the PR head is green and the change is understood.
6. Confirm Vercel Production deployed the resulting `main` SHA, not merely a nearby commit.
7. Re-test the affected Production routes and inspect runtime errors. For auth/security changes, also verify the relevant Supabase/provider state.
8. Record only material release evidence. Do not turn routine deployment into ceremony.

## Production acceptance

For every production release, verify at minimum:

- deployed Git SHA matches the intended `main` SHA;
- Vercel deployment state is READY;
- required GitHub checks passed for that exact head;
- changed public routes return the expected safe behavior;
- no new unexplained 5xx/runtime error appears in the acceptance window;
- auth, RLS, persona and privacy boundaries were not weakened by unrelated changes.

For public self-service work, issue #130 adds stricter gates: server-side CAPTCHA enforcement, production-suitable recovery email, recovery expiry/replay/non-enumeration behavior, candidate/recruiter persona authorization, abuse controls, privacy/deletion/support paths, and responsive/accessibility acceptance. Do not infer these from frontend presence or a successful build.

## Pre-release workload certification (Issue #130)

This gate is an executable regression baseline, not a customer service level or a prediction about human usage. It runs only against a loopback production build with the repository synthetic Auth/PostgREST provider, analytics and signup disabled, and unexpected browser egress blocked. A READY deployment, passing unit tests, or virtual-user count do not certify hosted load readiness.

### Critical journeys and workload assumptions

| Journey | Test behavior | Boundary |
| --- | --- | --- |
| Public discovery | Read `/`, `/candidates`, `/recruiters`, `/privacy`, `/support`, and one synthetic candidate-authorized brief; check status, content and identifier absence | No account or analytics identifiers |
| Candidate | Sign in to a disposable isolated Candidate account; analyze a synthetic resume through the real upload UI and parser route; read dashboard/resume/JD surfaces | No real resume, external job-provider traffic, or Production account |
| Collaboration | Read/revoke/recover a seeded synthetic Proof Brief; one authorized Recruiter submits feedback and retries the same review | Do not load-test token enumeration or generate a real public share link |
| Recruiter | Sign in to an isolated Recruiter account; read its role evidence workspace and the authorized brief/review flow | Candidate raw resume and unrelated account data must remain inaccessible |
| Negative paths | Wrong-owner and wrong-persona API access, duplicate/retry behavior, revoked-token access | Small, bounded functional probes only; not repeated attack traffic |

The initial implemented workload is one sequential smoke virtual user followed by three concurrent mixed virtual users: one public reader, one Candidate journey, and one Recruiter journey. The average stage runs five journey iterations per virtual user by default. These are deliberately small regression workloads selected to exercise concurrency and Product boundaries at zero cash; they are **not observed concurrency**, capacity estimates, cohort sizes, or evidence that three virtual users represent three people.

### Provisional service objectives

- **Correctness and isolation:** zero cross-user/cross-persona disclosure, zero unauthorized writes, zero lost acknowledged state changes, and no duplicate effects from retries. Any violation fails immediately.
- **Latency observation:** record p50/p95/p99 for the aggregate and each journey. The earlier two-second p95 proposal was not derived from hosted resource limits or user evidence, so the local baseline records it rather than treating it as a launch SLO. Any later hosted objective must separate server response, browser completion, and provider latency.
- **Reliability:** smoke and the deterministic local average stage require zero unexpected request, transport, browser-console, journey, and 5xx errors. Expected 403/404/409 results from named negative probes are classified separately and must match exactly. The earlier target of 200 requests per journey is not a statistical reliability claim and would add synthetic repetition without known quota value; preserve request counts and expand only for a stated question.
- **External providers and recovery:** record separate provider latency and failure rates; show a bounded, truthful fallback rather than a fabricated result. Email verification, password recovery, deletion and provider quotas are **single-journey acceptance**, never automated load traffic.

These are regression rules, not promises to customers. Adjust workload or objectives only from recorded evidence and known resource quotas, not to make a failing run appear green.

### Execution order — isolated environment only

1. **Preflight:** pin the exact Git commit and require a clean worktree for certifying runs. Build with explicit synthetic loopback values; keep analytics, public signup, public demo, Production services and third-party providers off. The harness refuses non-loopback targets.
2. **Smoke:** run `npm run test:reliability:smoke` after `npm run build:reliability`. One virtual user executes public, Candidate, Recruiter, negative/retry, revocation and recovery journeys sequentially. Stop on any correctness failure.
3. **Average:** only after smoke passes, run `npm run test:reliability:average`. Three mixed virtual users execute concurrently for five iterations each by default, then return to a one-user recovery probe. Capture p50/p95/p99, status classes, 5xx, correctness and available host/harness memory.
4. **Stress/spike/soak/breakpoint:** deferred. Do not infer safe limits from the local synthetic target. A later stage requires an isolated hosted target, explicit free quota/resource caps, target CPU/memory/connection observability, provider mocks, and a stated decision question. Do not seek a crash.

`npm run test:reliability:baseline` builds the isolated target and runs smoke before average. Set `SKILLMINT_RELIABILITY_AVERAGE_ITERATIONS` only to an integer from 1 through 20 for a bounded diagnostic variation. Certifying runs refuse a dirty worktree; `SKILLMINT_RELIABILITY_ALLOW_DIRTY=true` exists only for non-certifying harness development.

Abort immediately for tenant/privacy leakage, unauthorized state mutation, acknowledged-state loss, duplicate retry effects, any unexplained local error or 5xx, unexpected egress, provider throttling, paid-usage risk, or missing request/correctness observability. For a later hosted stage, also stop above 80% of a confirmed quota or the stage's predeclared latency/error abort line. Reset synthetic data between stages; do not repeatedly invoke account deletion, send real email, or stress third-party APIs.

### Evidence and release decision

The harness writes sanitized JSON to `test-results/prelaunch-reliability/<sha>-<stage>.json` and attaches it to Playwright output. It captures exact SHA/tree/cleanliness, environment, workload, journey/request counts, p50/p95/p99, 4xx/5xx classification, correctness gates, recovery, harness RSS, and explicit unavailable resource fields. Tokens and email-shaped values are redacted. `test-results` remains ignored; durable results belong in the [Prelaunch Reliability Baseline](PRELAUNCH_RELIABILITY_BASELINE.md) and the existing #130 acceptance record, not a parallel launch authority.

Only a fully passing isolated run permits a **separately authorized, low-volume Production smoke** against the exact READY release. Production smoke must not include stress, spike, soak or breakpoint stages. Load evidence is one prerequisite among security, data recovery, accessibility, real-user validation and commercial gates; it never opens public signup by itself.

## Rollback

If a Production release introduces a P0/P1 regression:

1. contain exposure first;
2. identify the last known-good exact SHA;
3. revert or redeploy the smallest safe change through the normal protected path;
4. verify the affected Production slice again;
5. preserve evidence needed to understand the failure.

Do not bypass Auth/RLS controls, disable security checks, or mutate Production data merely to restore a green UI.

For V16, the tested logical database path has an approximately 0.41-second local restore step, but that is not a full-service RTO. The dump excludes Storage object bytes and separately managed credentials, hosted Auth/OAuth/SMTP/provider settings, Edge Functions/secrets, Vercel, DNS, and firewall state. Use a reviewed forward repair after a committed defect unless incident command explicitly chooses restoration; never repair migration history or treat an older application deployment as schema rollback.

## Provider constraints

- Keep spend at zero unless the founder explicitly approves otherwise.
- Do not buy a domain or activate paid provider billing as part of routine deployment.
- A provider integration is not considered production-ready until its server-side configuration and real behavior are verified.
- Email/recovery delivery must not be described as reliable until a production-suitable sending path has been proven.

## Current launch blocker

### V16 necessity depends on scope — engineering assessment, not release approval

V16 is **not required for every conceivable release**: public discovery pages
are already live and do not need a new Proof Brief expiry migration. This does
not clear #130 or approve new accounts/features. For the implemented two-sided
sharing/recruiter flow, V16 remains a security/acceptance dependency: the app
checks the 14-day window, but pre-V16 `get_shared_proof_brief(text)` is callable
by `anon`/`authenticated` through the database API. Hiding links or blocking only
the Next.js page cannot close that direct boundary or revoke existing grants.

| Possible scope | V16 implication | Decision boundary |
| --- | --- | --- |
| Existing public discovery, privacy/support and truthful status | No new dependency on V16 | Preserve current controlled admission; no claim of #130 closure |
| Candidate-private, no public sharing or recruiter review | Potentially separable in a new reviewed design | Not safely achieved by UI hiding; must independently prove no reachable sharing/RPC grants, including old links, or use a truly disconnected scope |
| Current two-sided account/share/recruiter product | Required for the promised database-enforced expiry | Fresh recovery certification, separate migration approval and full #130 gates remain |

No restricted release is implemented or approved here. Any future proposal must
name its explicit feature/data surface, prove server **and direct database**
denial, preserve frozen contracts, and receive independent privacy/security and
founder review. Email recovery, abuse controls, persona/owner isolation, deletion,
accessibility and commercial-hosting gates still apply to an authenticated
restricted release. Do not reinterpret a smaller scope as permission to waive them.

The controlling public self-service gate is GitHub issue #130. It still needs a founder-controlled real recovery sender/mailbox journey and controlled human acceptance; synthetic email tests do not close it. Issue #195's repair was applied and accepted on December 28 and its specific issue is closed; V16 is a separate pending stage requiring fresh recovery certification and approval. Issue #184 separately blocks paid commercial launch until a zero-cash provider/plan is approved and proven compatible. Until those gates close with evidence, SkillMint may remain publicly viewable but signup must stay controlled and visitor-facing copy must explain the safe next step truthfully.

### December 30 zero-cost feasibility refinement — not a deployment approval

Current official [Netlify web-app guidance](https://www.netlify.com/solutions/web-applications/)
permits commercial use within Free limits. Its [credit policy](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/)
and [exhaustion behavior](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/billing-faq-for-credit-based-plans/)
mean the 300-credit hard cap can pause every project on the team. Treat this as
an availability constraint, not an unlimited production entitlement. No account,
billing setting, adapter, deployment or DNS change was made.

For the next separately reviewed local compatibility proof, preserve the current
Next.js runtime and test SSR/session cookies, protected API routes, callback
origins, no-store behavior and bounded PDF/DOCX extraction. Do not infer runtime
compatibility from a static build. Cloudflare's [10 ms Free CPU limit](https://developers.cloudflare.com/workers/platform/limits/)
and OpenNext's [experimental Node middleware support](https://opennext.js.org/cloudflare)
keep it a secondary candidate until measured. There is no new hosted-capacity
PASS, and the historical adapter proof must not be represented as current.

For #130, the next real recovery-email acceptance requires an approved known
disposable account and founder-controlled mailbox: sender/domain readiness,
delivery/timing, expiry, one-time/replay behavior, generic errors and abuse
controls. Do not send mail, change SMTP/CAPTCHA settings or enable signup from
this checklist. Existing synthetic coverage and controlled admission remain;
provider limits and distributed request protection must be verified on the
selected platform rather than invented with a process-local limiter.

### January 1 local Netlify proof — partial, not hosted acceptance

The actual application at `70c8158eca9bccc36ab53f266b6c84670200ff2a`
was exported into a disposable local directory, with no environment files,
account linking, provider token or deployment. The registry-pinned official
`@netlify/plugin-nextjs@5.16.14` tarball was inspected and extracted outside the
app source; no install hooks ran. Registry integrity:
`sha512-3qyda17OrZWr3txeKw4cS8Ph9CAoW02bjqfgXiTMW/oL8hWwdYIu7zhL3Dj/tpd68HO61R1iR2qDTu97cAbCeA==`.
The synthetic-only, allowlisted process environment used loopback Supabase
parameters. `NEXT_PRIVATE_STANDALONE=true next build` passed all 44 routes;
the adapter's actual `onBuild` hook with `IS_LOCAL=true` generated server,
edge, static, redirect and cache artifacts successfully. Its `onSuccess`
prewarming hook was deliberately not invoked.

The generated server handler was invoked with synthetic Netlify request
context and non-loopback fetch rejection. With an explicitly labeled cache-miss
stub (not a platform emulator), it proved unauthenticated `/upload` -> 307
`/login` with private/no-store caching, disabled `/auth/callback` -> 404,
and same-origin extraction without bearer -> 401 with no-store. Supplying the
realistic Host header is essential: without it the synthetic invocation correctly
failed origin validation with 403. No origin assertion was relaxed. Initial
test setup also failed because Turbopack forbids external dependency symlinks
and the extracted adapter's TypeScript was inside the app; copying dependencies
locally and moving tooling outside source fixed the setup, not the product.

This is a useful packaging and negative-boundary proof, not end-to-end hosting
acceptance. Direct invocation initially failed without Netlify Blobs context;
the cache stub does not prove real caching/ISR. Edge/Node proxy execution,
authenticated cookie refresh/isolation, enabled recovery/OAuth callbacks,
Turnstile, successful bounded PDF/DOCX parsing through the deployed adapter,
CDN header precedence, credit usage and rollback remain unverified. The next
local step is the official offline emulator with outbound denial and synthetic
providers, followed by separate approval before any account/deployment/origin
change. Keep the current provider untouched. Rollback must preserve independent
database schema state; reverting an application deployment is not SQL rollback.

### Reproducible offline handler proof and proxy blocker

The retained [packaging helper](../e2e/support/netlify-offline-package.mjs) and
[runtime proof](../e2e/support/netlify-offline-proof.mjs) replace temporary-only
evidence. They refuse a Git worktree or environment-bearing app directory,
require pinned adapter metadata and synthetic process configuration, and never
invoke the provider CLI, account linking, deployment or prewarming. Runtime
fetches and TCP sockets are restricted to the exact loopback fixture endpoint;
negative fetch/socket probes are rejected before connection. Cache access is an
explicit local 404 stub, not an emulator. All PDF/DOCX content is generated
synthetically in memory. Output contains only coarse case verdicts, not cookies,
tokens, resume text or provider responses. The only fixture state reset is the
dedicated loopback synthetic server.

Seven cases passed against the original isolated build: four concurrent A/B
authenticated SSR requests with no opposite-owner serialization, no session after
cookie absence, PDF/DOCX extraction, cross-origin denial, >4 MiB rejection and
missing-bearer denial. The initial cookie-absence probe incorrectly treated a
relative login Location as absolute; resolving it against the known loopback
origin and asserting that origin fixed the test, not the application.

The eighth case intentionally fails with `PROXY_NOT_PACKAGED` and process exit 1.
Both ordinary and adapter builds have empty proxy manifests. Installed Next
16.4.5 discovery code searches the parent of `src/app` (`src`), not the repository
root containing the current `proxy.ts`. A **disposable-only counterfactual**
placing identical logic at `src/proxy.ts` makes the build print Proxy, adds
`/_middleware` with the existing matcher, and causes adapter 5.16.14 to package
`___netlify-edge-handler-node-middleware`. No source move is committed here.
This is a reproducible integration defect, not proof of an authorization bypass:
SSR and extraction independently verify users. Normal cookie refresh cannot be
certified while its expected proxy is absent. The next bounded change requires
review of proxy placement plus actual refresh/matcher/owner-isolation regression
coverage; do not waive frozen contracts or claim packaging executes middleware.

Reproduction uses a fresh disposable export of the reviewed branch, never the
founder checkout. Prepare the previously reviewed 5.16.14 tarball separately;
verify its registry SHA-512 above before extraction outside the app. No installer
or Netlify CLI is needed. From the isolated repository:

```sh
proof_app=$(mktemp -d /private/tmp/skillmint-netlify-offline.XXXXXX)
git archive HEAD | tar -x -C "$proof_app"
cp -R node_modules "$proof_app/node_modules"
```

In that disposable directory, run:

```sh
env -i PATH=/opt/homebrew/bin:/usr/bin:/bin NEXT_PRIVATE_STANDALONE=true npm run build:reliability
```

This script sets only the reviewed synthetic configuration and disables
telemetry. Do not load any environment file. Back in the isolated repository,
set `proof_adapter` to the verified extracted adapter directory and run:

```sh
env -i PATH=/opt/homebrew/bin:/usr/bin:/bin node e2e/support/netlify-offline-package.mjs \
  --app-dir "$proof_app" --adapter-dir "$proof_adapter"
```

Then start `node e2e/support/synthetic-auth-server.mjs` in a separate local
Terminal, and invoke the runtime proof from the repository with:

```sh
env -i PATH=/opt/homebrew/bin:/usr/bin:/bin NETLIFY_DEV=true \
  NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 \
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=synthetic-reliability-publishable-key \
  NEXT_PUBLIC_APP_URL=http://127.0.0.1:3100 SUPABASE_SECRET_KEY=synthetic-local-key \
  node e2e/support/netlify-offline-proof.mjs --app-dir "$proof_app"
```

Expected current result is seven PASS and one proxy FAIL, **not acceptance**.
Stop the synthetic server after use. Do not run the counterfactual source move
against a real worktree or treat its packaging result as a deployed fix. No
official Deno/Netlify edge emulator is present in the current local environment;
edge execution, expired-cookie refresh, CDN/cache behavior and hosted quotas
remain unverified. No SMTP research, ticket polling or dependency monitoring is
duplicated here; those remain in Atlas's existing scope.

### January 1 recovery delivery decision

Official [Brevo transactional SMTP guidance](https://www.brevo.com/products/transactional-email/)
offers 300 emails/day on Free without a credit card, making it a viable candidate
for separately approved sender setup—not demonstrated delivery. [Resend Free](https://resend.com/docs/knowledge-base/account-quotas-and-limits)
offers 100/day and 3,000/month; sender-domain verification remains necessary.
No live sending-domain state was rechecked and no email was sent. Founder must
identify an already-owned controllable domain/sender and approve provider/DNS
configuration separately; do not buy a domain, enable paid overages or count a
test sender limited to the account owner as production delivery.

The next acceptance is one approved disposable identity/mailbox: actual receipt
and timing, trusted callback origin, expiry, one-time use/replay denial,
non-enumeration and provider-enforced CAPTCHA/rate limits. Client token lifecycle
and the 21 passing synthetic recovery/persona tests do not establish provider-side
enforcement. Direct Auth API requests bypass UI cooldowns; a per-process counter
would not fix distributed abuse. Maintain controlled admission and no public
signup until the provider boundary and the chosen host's shared abuse controls
have evidence. SMTP quota exhaustion is an availability risk, not permission to
buy capacity.

### Application-specific hosting fit — December 30

The current application uses Next.js App Router `16.4.5`, server components,
cookie-refreshing `proxy.ts`/Supabase SSR, protected Node route handlers and
`runtime="nodejs"` extraction of up to 4 MiB PDF/DOCX/TXT uploads. It requires
Node crypto/buffers, package/parser compatibility, private `no-store` responses,
security headers and callback-origin correctness; a static-only host cannot run
this authenticated application unchanged.

| Architecture boundary | Netlify Free | Cloudflare Workers Free |
| --- | --- | --- |
| Commercial terms / cost | Explicitly permits commercial use; hard 300-credit ceiling, team-wide pause risk | Free quota is bounded; no paid Workers plan assumed |
| App Router / SSR / route handlers | Official adapter maps them to serverless functions; closest architecture fit, not a SkillMint runtime PASS | Requires reviewed OpenNext compatibility proof, not the historical adapter build |
| Session proxy and headers | Test cookie refresh and request/response isolation; Netlify evaluates headers/redirects after middleware | Experimental Node middleware support requires exact-version proof |
| Node extraction and bounded binary requests | Verify actual multipart/base64 limits, parser packaging, CPU/memory and timeout before selection | 10 ms Free CPU makes SSR/parser workloads a measured go/no-go risk; do not assume Node compatibility implies native-addon support |
| Recovery / secrets / release | Existing Supabase remains separate; new callback origin, sender, secret custody and rollback need explicit approval | Same independent gates; no automatic Auth/SMTP migration |

Official [Next.js mapping and limitations](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/)
support Netlify as the first candidate for an isolated compatibility proof, not
as an approved host. At that December 30 checkpoint no adapter was installed,
account created, environment copied, domain changed or hosted test run. The January
1 local proof above supersedes only the adapter-packaging portion. The proof must pin its reviewed
adapter despite the provider's auto-update recommendation and test actual
SkillMint boundaries. Capacity, cold starts and outage tolerance remain unproved;
no commercial-compatible **and verified-runtime** zero-cost replacement is yet
established. Hosting choice does not supply a production-suitable email sender.
