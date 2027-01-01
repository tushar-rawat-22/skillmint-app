# Security policy

## Reporting a vulnerability

Please use [GitHub private vulnerability reporting](https://github.com/tushar-rawat-22/skillmint-app/security/advisories/new) for suspected security or privacy problems. Do not open a public issue with exploit details, credentials, resume content, account identifiers, or environment configuration.

Include the affected route or component, the conditions needed to reproduce the issue, the likely impact, and a minimal proof of concept that contains no real personal data. Reports will be triaged against the current `main` branch.

## Supported version

SkillMint is publicly discoverable with controlled account admission. Only the current `main` branch is supported; historical branches and preview artifacts are not maintained releases.

## December 30 dependency correction — PR #209, merged

The development-only transitive `minimatch` advisory
[GHSA-p9q2-3w37-w9wr](https://github.com/advisories/GHSA-p9q2-3w37-w9wr)
affects `>=11.0.0, <11.0.25`. Dependabot's existing `11.0.31` change is
retained with its attribution. The exact lockfile diff changes three development
nodes only: `minimatch` `11.0.12` to `11.0.31`, required
`@isaacs/nonrecursive-glob-match` `1.1.0` to `1.1.14`, and its nested
`brace-expansion` `5.1.4` to `5.1.6`. No package is added/removed, production
dependency changes, or application behavior change is intended.

Registry integrity values match the lockfile. The
[upstream release](https://github.com/isaacs/minimatch/releases/tag/v11.0.31)
tag and registry `gitHead` identify `cdcd3ab3aefed6df9b4b510b26ddf3313c7071ab`.
Old/new package script inventories were inspected: maintainer build/test/release
scripts changed, including `prepare`, but none of these three packages has
`preinstall`, `install` or `postinstall`. Registry dependencies are not Git-source
installs; local verification used `npm ci --ignore-scripts`, not those maintainer
scripts. Registry package integrity is not a claim of a complete upstream code audit.

The original Phase 1A failure was reproduced before correction. Its whole-file
lock pin is updated only to these reviewed bytes; exact dependency versions,
development-only flags and absence of install-hook markers are additionally
asserted. Historical baseline, semver, product and migration pins remain intact.
Local Phase 1A, lint, build and production/development audits pass, with zero
audit findings and one pre-existing dashboard lint warning. Independent review
and exact-head protected CI passed. Founder-authorized protected squash merge
produced `d1bb132016917f5ee842b06585c2ce1150a16ab6`; post-merge evidence is
tracked separately from those pre-merge checks.

## Current boundaries

### January 1 dependency audit correction — merged PR #212

PR #211 merged as `70c8158eca9bccc36ab53f266b6c84670200ff2a` after its
reviewed head passed protected checks. Main's subsequent quality run
[53166170890](https://github.com/tushar-rawat-22/skillmint-app/actions/runs/53166170890)
failed at the development dependency audit, before browser tests:
[GHSA-2xrw-5p2q-h55j](https://github.com/advisories/GHSA-2xrw-5p2q-h55j)
affects js-yaml through 4.3.2. This is not evidence of a networkidle failure.

The scoped correction pins the existing override to patched 4.3.3. Only that
development lock node's version, resolved URL and registry integrity change;
argparse and every other lock node remain unchanged. Published package metadata
has no preinstall/install/postinstall hooks. Local installation explicitly used
`--ignore-scripts`. The frozen whole-file pin moves only to these reviewed bytes;
historical baseline, migration hashes and all product assertions remain intact.
Production-only and full dependency audits now report zero vulnerabilities;
Phase 1A passes all 22 checks, lint passes with the existing dashboard warning,
and the ordinary build passes. Independent review and exact-head quality,
OAuth, both CodeQL analyzers and Preview passed before the founder-authorized
protected squash merge `2de8f29a8332ec7d09d827a78fc58c395e464fdd`.
Post-merge quality run 53169370895, OAuth, both CodeQL analyzers and exact-SHA
Production deployment also passed/are READY. Broader launch readiness remains
separate and blocked by the documented outstanding acceptance gates.

- Public signup, analytics collection, and payments remain disabled. Candidate-authorized link-only Proof Brief sharing exists; V16's 14-day database expiry enforcement remains pending and unauthorized in Production.
- The synthetic demo must not contact Supabase, write browser storage, emit analytics, accept uploads, or process real candidate data.
- Real resume extraction requires a server-verified user and independently verified bearer identity, enforces same-origin and bounded-request checks, and returns finite public errors.
- Administrative Supabase credentials are server-only and must never enter browser bundles, logs, screenshots, fixtures, or client-prefixed environment variables.
- Resume parsing handles untrusted input within fixed file, archive, and extracted-text limits. It does not make candidate evidence externally verified.
- Historical encrypted logical recovery artifacts passed bounded isolated restoration and were disposed under their retention procedures. No current certified artifact is claimed. Recovery does not cover Storage object bytes, credentials, hosted Auth/provider configuration, Edge Functions/secrets, Vercel, DNS, or firewall state. Do not represent it as provider-managed PITR or full-service recovery. Fresh synchronized certification remains blocked on independently evidenced DDL/role coverage; see the [rollout authority](docs/PRODUCTION_SCHEMA_ROLLOUT.md).

The authenticated extraction endpoint does not include a process-local rate limiter. That would not provide reliable protection across serverless instances. During controlled account admission, cohort access and hosting/provider request controls remain the operational abuse boundary; a distributed rate limit should be introduced only with an explicitly selected production platform and shared backing service.
